import {
  getAll, saveIncident, updateIncidentStatus
} from '../services/storageService.js';
import { ValidationError } from '../services/storageService.js';
import { on, off } from '../eventBus.js';
import * as modal from '../components/modal.js';
import * as toast from '../components/toast.js';
import { encode, generateImage } from '../services/qrService.js';
import {
  el, btn, heading, makeField, showFieldErrors,
  badge, dateText, emptyMessage, errorText
} from './pageHelpers.js';

const SEV_CLASS = {
  Low:      'sev-low',
  Medium:   'sev-medium',
  High:     'sev-high',
  Critical: 'sev-critical',
};

export function init(container) {
  let records = [];
  let view = 'list';
  let selected = null;
  let severityFilter = 'All';
  let statusFilter = 'All';

  async function showQR(record, type) {
    try {
      const jsonString = encode(record, type);
      const imageURL = await generateImage(jsonString);

      const body = el('div');
      body.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:var(--sp-5);';

      const image = document.createElement('img');
      image.src = imageURL;
      image.alt = `RELAY ${type} QR code`;
      image.width = 240;
      image.height = 240;
      image.style.cssText = 'max-width:100%;height:auto;background:white;padding:12px;border-radius:var(--r-lg);border:1px solid var(--c-border);';

      const caption = el('p', 'Scan this code with another RELAY device to share this record.');
      caption.style.cssText = 'font-size:var(--text-sm);color:var(--c-text-muted);text-align:center;margin:0;';

      const dataLabel = el('p', 'Encoded data');
      dataLabel.style.cssText = 'font-size:var(--text-xs);font-weight:700;color:var(--c-text-muted);text-transform:uppercase;letter-spacing:0.05em;width:100%;';

      const data = el('pre', jsonString);
      data.className = 'qr-json-preview';
      data.style.width = '100%';

      body.append(image, caption, dataLabel, data);

      modal.open({
        title: 'Generated QR Code',
        body,
        actions: [
          { label: 'Close', onClick: () => modal.close() }
        ]
      });
    } catch (error) {
      toast.show(errorText(error), 'error');
    }
  }

  async function load() {
    try {
      records = await getAll('incidents');
      renderList();
    } catch (error) {
      toast.show(errorText(error), 'error');
    }
  }

  function renderList() {
    view = 'list';
    container.replaceChildren();

    // Header with action
    const actionsEl = el('div');
    actionsEl.style.cssText = 'display:flex;gap:var(--sp-3);flex-shrink:0;';
    actionsEl.appendChild(btn('+ New Incident', () => renderForm(), 'button', 'primary'));

    heading(container, 'Incidents', 'Record and monitor community incidents.', actionsEl);

    // Toolbar
    const toolbar = el('div');
    toolbar.className = 'toolbar';

    const filters = el('div');
    filters.className = 'toolbar-filters';

    const severityLabel = el('label', 'Severity');
    severityLabel.htmlFor = 'filter-severity';
    severityLabel.className = 'visually-hidden';

    const severity = el('select');
    severity.className = 'filter-select';
    severity.id = 'filter-severity';
    ['All', 'Low', 'Medium', 'High', 'Critical'].forEach(v => {
      const o = el('option', v); o.value = v; severity.appendChild(o);
    });
    severity.value = severityFilter;
    severity.setAttribute('aria-label', 'Filter by severity');

    const statusLabel = el('label', 'Status');
    statusLabel.htmlFor = 'filter-status';
    statusLabel.className = 'visually-hidden';

    const status = el('select');
    status.className = 'filter-select';
    status.id = 'filter-status';
    ['All', 'Open', 'Closed'].forEach(v => {
      const o = el('option', v); o.value = v; status.appendChild(o);
    });
    status.value = statusFilter;
    status.setAttribute('aria-label', 'Filter by status');

    severity.addEventListener('change', () => { severityFilter = severity.value; renderCards(); });
    status.addEventListener('change', () => { statusFilter = status.value; renderCards(); });

    filters.append(severity, status);
    toolbar.appendChild(filters);
    container.appendChild(toolbar);

    const list = el('div');
    list.id = 'incident-list';
    list.className = 'incident-list';
    container.appendChild(list);
    renderCards();
  }

  function renderCards() {
    const list = container.querySelector('#incident-list');
    if (!list) return;
    list.replaceChildren();

    const filtered = records
      .filter(r => severityFilter === 'All' || r.severity === severityFilter)
      .filter(r => statusFilter === 'All' || r.status === statusFilter)
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

    if (!filtered.length) {
      list.appendChild(emptyMessage('No incidents match the selected filters.'));
      return;
    }

    filtered.forEach(record => {
      const card = el('article');
      card.className = `incident-card ${SEV_CLASS[record.severity] || ''}`;

      // Header row
      const header = el('div');
      header.className = 'incident-card-header';

      const title = el('h2', record.title);
      title.className = 'incident-card-title';

      const badges = el('div');
      badges.className = 'incident-card-badges';
      badges.append(badge(record.severity), badge(record.status));

      header.append(title, badges);

      // Meta grid
      const meta = el('div');
      meta.className = 'incident-card-meta';

      function metaItem(label, value) {
        const item = el('div');
        item.className = 'meta-item';
        const strong = el('strong', label);
        const span = el('span', value || '—');
        item.append(strong, span);
        return item;
      }

      meta.append(
        metaItem('Location', record.location),
        metaItem('Category', record.category),
        metaItem('Recorded', dateText(record.timestamp))
      );

      // Actions
      const actions = el('div');
      actions.className = 'incident-card-actions';
      actions.append(
        btn('View details', () => renderDetail(record.id), 'button', 'secondary'),
        btn('Generate QR', () => showQR(record, 'incident'), 'button', 'ghost')
      );

      card.append(header, meta, actions);
      list.appendChild(card);
    });
  }

  function renderDetail(id) {
    selected = records.find(r => r.id === id);
    if (!selected) return renderList();
    view = 'detail';
    container.replaceChildren();

    // Back button
    const back = el('button', '← Back to Incidents');
    back.className = 'back-link';
    back.addEventListener('click', renderList);
    container.appendChild(back);

    // Header
    const actionsEl = el('div');
    actionsEl.style.cssText = 'display:flex;gap:var(--sp-3);flex-wrap:wrap;flex-shrink:0;';
    actionsEl.appendChild(btn('Edit Incident', () => renderForm(selected), 'button', 'secondary'));
    actionsEl.appendChild(btn('Generate QR', () => showQR(selected, 'incident'), 'button', 'ghost'));
    if (selected.status === 'Open') {
      actionsEl.appendChild(btn('Close Incident', () => confirmClose(selected), 'button', 'danger'));
    }

    heading(container, selected.title, `${selected.severity} severity · ${selected.status}`, actionsEl);

    // Detail panel
    const panel = el('div');
    panel.className = 'detail-panel';

    function detailRow(label, value) {
      const row = el('div');
      row.className = 'detail-panel-row';
      const lEl = el('div', label);
      lEl.className = 'detail-panel-label';
      const vEl = el('div', value || '—');
      vEl.className = 'detail-panel-value';
      row.append(lEl, vEl);
      return row;
    }

    panel.append(
      detailRow('Location',  selected.location),
      detailRow('Category',  selected.category),
      detailRow('Severity',  selected.severity),
      detailRow('Status',    selected.status),
      detailRow('Recorded',  dateText(selected.timestamp))
    );

    // Description section
    if (selected.description) {
      const desc = el('div');
      desc.className = 'detail-panel-description';
      const descLabel = el('p', 'Description');
      descLabel.style.cssText = 'font-size:var(--text-xs);font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:var(--c-text-muted);margin-bottom:var(--sp-2);';
      const descText = el('p', selected.description);
      desc.append(descLabel, descText);
      panel.appendChild(desc);
    }

    container.appendChild(panel);
  }

  function confirmClose(record) {
    modal.open({
      title: 'Close incident?',
      body: `Are you sure you want to close "${record.title}"? This marks the incident as resolved.`,
      actions: [
        { label: 'Cancel', onClick: () => modal.close() },
        { label: 'Close Incident', type: 'danger', onClick: async () => {
          modal.close();
          try {
            await updateIncidentStatus(record.id, 'Closed');
            toast.show('Incident closed.', 'success');
            await load();
            renderDetail(record.id);
          } catch (error) {
            toast.show(errorText(error), 'error');
          }
        }}
      ]
    });
  }

  function renderForm(record = null) {
    view = 'form';
    container.replaceChildren();

    // Back button
    const back = el('button', record ? '← Back to Incident' : '← Back to Incidents');
    back.className = 'back-link';
    back.addEventListener('click', record ? () => renderDetail(record.id) : renderList);
    container.appendChild(back);

    heading(
      container,
      record ? 'Edit Incident' : 'Report New Incident',
      'Fill in the details below. All fields marked are required.'
    );

    const formCard = el('div');
    formCard.className = 'form-card';

    const form = el('form');
    form.noValidate = true;
    const title    = makeField(form, 'Incident title', 'title', record?.title || '');
    const desc     = makeField(form, 'Description', 'description', record?.description || '', 'textarea');
    const location = makeField(form, 'Location', 'location', record?.location || '');
    const severity = makeField(form, 'Severity', 'severity', record?.severity || 'Low', 'select',
      ['Low', 'Medium', 'High', 'Critical']);
    const category = makeField(form, 'Category', 'category', record?.category || '');

    const actions = el('div');
    actions.className = 'form-actions';
    const submit = btn(record ? 'Save Changes' : 'Create Incident', () => {}, 'submit', 'primary');
    const cancel = btn('Cancel', record ? () => renderDetail(record.id) : renderList, 'button', 'secondary');
    actions.append(submit, cancel);
    form.appendChild(actions);

    form.addEventListener('submit', async event => {
      event.preventDefault();
      const data = {
        title:       title.value.trim(),
        description: desc.value.trim(),
        location:    location.value.trim(),
        severity:    severity.value,
        category:    category.value.trim()
      };
      if (record) data.id = record.id;
      try {
        await saveIncident(data);
        toast.show(record ? 'Incident updated.' : 'Incident created.', 'success');
        await load();
      } catch (error) {
        if (error instanceof ValidationError) showFieldErrors(form, error.fields);
        else toast.show(errorText(error), 'error');
      }
    });

    formCard.appendChild(form);
    container.appendChild(formCard);
  }

  const handleChange = event => {
    if (event?.store === 'incidents' && view === 'list') load();
    else if (event?.store === 'incidents' && view === 'detail') {
      load().then(() => { if (selected) renderDetail(selected.id); });
    }
  };

  on('data:changed', handleChange);
  load();
  return () => off('data:changed', handleChange);
}
