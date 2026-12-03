import {
  saveRequest,
  fulfillRequest,
  getAll,
  ValidationError
} from '../services/storageService.js';
import { match } from '../services/matcherService.js';
import { on, off } from '../eventBus.js';
import * as modal from '../components/modal.js';
import * as toast from '../components/toast.js';
import {
  el, btn, heading, makeField, showFieldErrors,
  badge, emptyMessage, errorText, dateText
} from './pageHelpers.js';

const RESOURCE_TYPES = ['Water', 'Food', 'Medicine', 'Transportation', 'Shelter'];
const PRIORITIES     = ['Low', 'Medium', 'High', 'Urgent'];

export function init(container) {
  let requests = [];
  let resources = [];
  let requestFilter = 'Open';
  let selectedRequestId = null;
  let destroyed = false;

  async function loadData() {
    try {
      const [loadedRequests, loadedResources] = await Promise.all([
        getAll('requests'),
        getAll('resources')
      ]);
      if (destroyed) return;
      requests  = loadedRequests;
      resources = loadedResources;
      render();
    } catch (error) {
      toast.show(errorText(error), 'error');
    }
  }

  function getSelectedRequest() {
    return requests.find(r => r.id === selectedRequestId);
  }

  function render() {
    if (destroyed) return;
    container.replaceChildren();

    heading(
      container,
      'Resource Matching',
      'Match community resource requests with what\'s available.'
    );

    renderRequestForm();

    const layout = el('div');
    layout.className = 'matching-layout';

    const leftCol = el('div');
    renderRequestList(leftCol);

    const rightCol = el('div');
    renderSelectedRequest(rightCol);

    layout.append(leftCol, rightCol);
    container.appendChild(layout);
  }

  function renderRequestForm() {
    const formCard = el('div');
    formCard.className = 'matching-request-form-card';

    const title = el('h2', 'Request a Resource');
    title.style.cssText = 'font-size:var(--text-base);font-weight:700;color:var(--c-navy);margin-bottom:var(--sp-5);padding-bottom:var(--sp-3);border-bottom:1px solid var(--c-border);';
    formCard.appendChild(title);

    const form = el('form');
    form.noValidate = true;

    makeField(form, 'Resource type', 'resourceType', 'Water', 'text', RESOURCE_TYPES);

    const quantity = makeField(form, 'Quantity required', 'quantity', '1', 'number');
    quantity.min      = '1';
    quantity.step     = '1';
    quantity.required = true;

    makeField(form, 'Required location', 'location', '', 'text');
    makeField(form, 'Priority', 'priority', 'Medium', 'text', PRIORITIES);

    const submit = btn('Find Matching Resources', null, 'submit', 'primary');
    submit.style.width = '100%';
    submit.style.justifyContent = 'center';
    form.appendChild(submit);

    form.addEventListener('submit', async event => {
      event.preventDefault();
      const data = {
        resourceType: form.elements.resourceType.value,
        quantity:     Number(form.elements.quantity.value),
        location:     form.elements.location.value.trim(),
        priority:     form.elements.priority.value
      };
      try {
        const requestId = await saveRequest(data);
        selectedRequestId = requestId;
        requestFilter = 'Open';
        await loadData();
        toast.show('Request saved. Matching resources shown below.', 'success');
      } catch (error) {
        if (error instanceof ValidationError) showFieldErrors(form, error.fields);
        else toast.show(errorText(error), 'error');
      }
    });

    formCard.appendChild(form);
    container.appendChild(formCard);
  }

  function renderRequestList(section) {
    const header = el('div');
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:var(--sp-4);';

    const title = el('h2', 'Requests');
    title.style.cssText = 'font-size:var(--text-sm);font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:var(--c-text-muted);';

    const filter = el('select');
    filter.className = 'filter-select';
    ['Open', 'Fulfilled'].forEach(status => {
      const opt = el('option', status);
      opt.value = status;
      filter.appendChild(opt);
    });
    filter.value = requestFilter;
    filter.setAttribute('aria-label', 'Filter requests by status');

    filter.addEventListener('change', () => {
      requestFilter = filter.value;
      const visible = requests.filter(r => r.status === requestFilter);
      if (!visible.some(r => r.id === selectedRequestId)) {
        selectedRequestId = visible[0]?.id ?? null;
      }
      render();
    });

    header.append(title, filter);
    section.appendChild(header);

    const visible = requests
      .filter(r => r.status === requestFilter)
      .sort((a, b) => b.timestamp - a.timestamp);

    if (!visible.length) {
      section.appendChild(emptyMessage(`No ${requestFilter.toLowerCase()} requests.`));
      return;
    }

    visible.forEach(request => {
      const card = el('div');
      card.className = 'matching-request-card' + (request.id === selectedRequestId ? ' selected' : '');
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.setAttribute('aria-pressed', String(request.id === selectedRequestId));

      const header = el('div');
      header.style.cssText = 'display:flex;align-items:flex-start;justify-content:space-between;gap:var(--sp-3);margin-bottom:var(--sp-2);';

      const titleEl = el('h3', `${request.resourceType}`);
      titleEl.style.cssText = 'font-size:var(--text-sm);font-weight:700;color:var(--c-navy);flex:1;';

      const badgeEl = badge(request.priority);
      header.append(titleEl, badgeEl);

      const qty = el('div', `${request.quantity} needed`);
      qty.style.cssText = 'font-size:var(--text-xs);color:var(--c-text-muted);margin-bottom:var(--sp-1);';

      const loc = el('div', request.location);
      loc.style.cssText = 'font-size:var(--text-xs);color:var(--c-text-muted);';

      const statusBadge = badge(request.status);
      statusBadge.style.marginTop = 'var(--sp-2)';

      card.append(header, qty, loc, statusBadge);

      const selectFn = () => {
        selectedRequestId = request.id;
        render();
      };
      card.addEventListener('click', selectFn);
      card.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectFn(); }
      });

      section.appendChild(card);
    });
  }

  function renderSelectedRequest(section) {
    const request = getSelectedRequest();

    if (!request) {
      const placeholder = el('div');
      placeholder.className = 'empty-state';
      placeholder.style.minHeight = '200px';
      const p = el('p', 'Select a request on the left to view matching resources.');
      placeholder.appendChild(p);
      section.appendChild(placeholder);
      return;
    }

    // Panel header
    const panelHeader = el('div');
    panelHeader.style.cssText = 'display:flex;align-items:flex-start;justify-content:space-between;gap:var(--sp-4);margin-bottom:var(--sp-5);flex-wrap:wrap;';

    const info = el('div');
    const matchTitle = el('h2', `${request.resourceType} · ${request.quantity} requested`);
    matchTitle.style.cssText = 'font-size:var(--text-base);font-weight:700;color:var(--c-navy);margin-bottom:var(--sp-1);';
    const matchSub = el('p', `Location: ${request.location} · ${dateText(request.timestamp)}`);
    matchSub.style.cssText = 'font-size:var(--text-xs);color:var(--c-text-muted);';
    info.append(matchTitle, matchSub);

    const statusEl = badge(request.status);
    panelHeader.append(info, statusEl);
    section.appendChild(panelHeader);

    if (request.status === 'Fulfilled') {
      section.appendChild(emptyMessage('This request has already been fulfilled.'));
      return;
    }

    let results;
    try {
      results = match(request, resources);
    } catch (error) {
      toast.show(errorText(error), 'error');
      return;
    }

    if (!results.length) {
      section.appendChild(
        emptyMessage('No available resources of the requested type were found.')
      );
      return;
    }

    const title = el('h3', `${results.length} match${results.length !== 1 ? 'es' : ''} found`);
    title.className = 'section-title';
    title.style.marginBottom = 'var(--sp-4)';
    section.appendChild(title);

    results.forEach(result => {
      const resource = result.resource;
      const card = el('div');
      card.className = 'matching-result-card';

      // Resource header
      const rHeader = el('div');
      rHeader.style.cssText = 'display:flex;align-items:flex-start;justify-content:space-between;gap:var(--sp-3);margin-bottom:var(--sp-3);flex-wrap:wrap;';

      const rTitle = el('h3', resource.description || resource.type);
      rTitle.style.cssText = 'font-size:var(--text-sm);font-weight:700;color:var(--c-navy);flex:1;';

      const rBadges = el('div');
      rBadges.style.cssText = 'display:flex;gap:var(--sp-2);flex-wrap:wrap;flex-shrink:0;';
      rBadges.append(badge(resource.type), badge(resource.status));

      rHeader.append(rTitle, rBadges);

      // Score bar
      const scoreRow = el('div');
      scoreRow.style.cssText = 'display:flex;align-items:center;gap:var(--sp-3);margin-bottom:var(--sp-2);';
      const scoreLabel = el('span', `Match score: ${result.score}/100`);
      scoreLabel.style.cssText = 'font-size:var(--text-xs);font-weight:700;color:var(--c-text-muted);flex-shrink:0;';
      scoreRow.appendChild(scoreLabel);

      const scoreBarWrapper = el('div');
      scoreBarWrapper.className = 'matching-score-bar';
      scoreBarWrapper.style.flex = '1';
      const scoreBarFill = el('div');
      scoreBarFill.className = 'matching-score-fill';
      scoreBarFill.style.width = `${result.score}%`;
      scoreBarWrapper.appendChild(scoreBarFill);
      scoreRow.appendChild(scoreBarWrapper);

      // Explanation
      const explanation = el('p', result.explanation);
      explanation.className = 'matching-explanation';

      // Resource details
      const details = el('div');
      details.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:var(--sp-2) var(--sp-5);margin:var(--sp-3) 0;';

      function detailItem(label, value) {
        const d = el('div');
        d.style.cssText = 'font-size:var(--text-xs);color:var(--c-text-muted);';
        const s = el('strong', `${label}: `);
        s.style.cssText = 'font-weight:700;color:var(--c-text-secondary);';
        d.append(s, document.createTextNode(value || '—'));
        return d;
      }

      details.append(
        detailItem('Quantity', `${resource.quantity} ${resource.unit}`),
        detailItem('Location', resource.location),
        detailItem('Contact',  resource.contact)
      );

      const fulfillBtn = btn('Mark as Fulfilled', () => confirmFulfillment(request, resource), 'button', 'primary');

      card.append(rHeader, scoreRow, explanation, details, fulfillBtn);
      section.appendChild(card);
    });
  }

  function confirmFulfillment(request, resource) {
    const message = el('p', `Fulfil this ${request.resourceType} request using the resource at ${resource.location}? The request will be marked Fulfilled and this resource will become Unavailable.`);

    modal.open({
      title: 'Confirm Fulfilment',
      body: message,
      actions: [
        { label: 'Cancel', type: 'secondary', onClick: () => modal.close() },
        { label: 'Confirm Fulfilment', type: 'primary', onClick: async () => {
          try {
            await fulfillRequest(request.id, resource.id);
            modal.close();
            selectedRequestId = request.id;
            requestFilter = 'Fulfilled';
            await loadData();
            toast.show('Request fulfilled successfully.', 'success');
          } catch (error) {
            modal.close();
            toast.show(errorText(error), 'error');
          }
        }}
      ]
    });
  }

  function handleDataChanged(change) {
    if (change?.store === 'resources' || change?.store === 'requests') {
      loadData();
    }
  }

  on('data:changed', handleDataChanged);
  loadData();

  return function cleanup() {
    destroyed = true;
    off('data:changed', handleDataChanged);
  };
}
