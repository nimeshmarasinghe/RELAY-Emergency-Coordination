import {
  getAll, saveResource, deleteResource, ValidationError
} from '../services/storageService.js';
import { on, off } from '../eventBus.js';
import * as modal from '../components/modal.js';
import * as toast from '../components/toast.js';
import { encode, generateImage } from '../services/qrService.js';
import {
  el, btn, heading, makeField, showFieldErrors,
  badge, emptyMessage, errorText
} from './pageHelpers.js';

export function init(container) {
  let records = [];
  let typeFilter = 'All';
  let statusFilter = 'All';
  let view = 'list';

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
      records = await getAll('resources');
      if (view === 'list') renderList();
    } catch (error) {
      toast.show(errorText(error), 'error');
    }
  }

  function renderList() {
    view = 'list';
    container.replaceChildren();

    const actionsEl = el('div');
    actionsEl.appendChild(btn('+ Add Resource', () => renderForm(), 'button', 'primary'));

    heading(container, 'Resources', 'Track supplies and support available to the community.', actionsEl);

    // Toolbar
    const toolbar = el('div');
    toolbar.className = 'toolbar';

    const filters = el('div');
    filters.className = 'toolbar-filters';

    const typeSelect = el('select');
    typeSelect.className = 'filter-select';
    typeSelect.setAttribute('aria-label', 'Filter resources by type');
    ['All', 'Water', 'Food', 'Medicine', 'Transportation', 'Shelter'].forEach(v => {
      const o = el('option', v); o.value = v; typeSelect.appendChild(o);
    });
    typeSelect.value = typeFilter;

    const statusSelect = el('select');
    statusSelect.className = 'filter-select';
    statusSelect.setAttribute('aria-label', 'Filter resources by availability');
    ['All', 'Available', 'Unavailable'].forEach(v => {
      const o = el('option', v); o.value = v; statusSelect.appendChild(o);
    });
    statusSelect.value = statusFilter;

    typeSelect.addEventListener('change', () => { typeFilter = typeSelect.value; renderCards(); });
    statusSelect.addEventListener('change', () => { statusFilter = statusSelect.value; renderCards(); });

    filters.append(typeSelect, statusSelect);
    toolbar.appendChild(filters);
    container.appendChild(toolbar);

    const grid = el('div');
    grid.id = 'resource-list';
    grid.className = 'resource-grid';
    container.appendChild(grid);
    renderCards();
  }

  function renderCards() {
    const grid = container.querySelector('#resource-list');
    if (!grid) return;
    grid.replaceChildren();

    const filtered = records
      .filter(r => typeFilter === 'All' || r.type === typeFilter)
      .filter(r => statusFilter === 'All' || r.status === statusFilter);

    if (!filtered.length) {
      // Replace grid with full-width empty state
      grid.className = '';
      grid.appendChild(emptyMessage('No resources match the selected filters.'));
      return;
    }

    grid.className = 'resource-grid';

    filtered.forEach(record => {
      const card = el('article');
      card.className = 'resource-card';

      // Header
      const header = el('div');
      header.className = 'resource-card-header';

      const title = el('h2', record.description);
      title.className = 'resource-card-title';

      const badges = el('div');
      badges.style.cssText = 'display:flex;flex-direction:column;align-items:flex-end;gap:var(--sp-2);';
      badges.append(badge(record.type), badge(record.status));

      header.append(title, badges);

      // Quantity
      const qty = el('div');
      qty.className = 'resource-card-qty';
      qty.innerHTML = `${record.quantity} <span>${record.unit}</span>`;

      // Info rows
      const info = el('div');
      info.className = 'resource-card-info';

      function infoRow(label, value) {
        const row = el('div');
        row.style.cssText = 'font-size:var(--text-xs);color:var(--c-text-muted);display:flex;gap:var(--sp-2);';
        const lEl = el('span', `${label}:`);
        lEl.style.cssText = 'font-weight:700;color:var(--c-text-secondary);flex-shrink:0;';
        const vEl = el('span', value || '—');
        row.append(lEl, vEl);
        return row;
      }

      info.append(
        infoRow('Location', record.location),
        infoRow('Contact', record.contact)
      );

      // Actions
      const actions = el('div');
      actions.className = 'resource-card-actions';
      actions.append(
        btn('Edit', () => renderForm(record), 'button', 'secondary'),
        btn('QR Code', () => showQR(record, 'resource'), 'button', 'ghost'),
        btn('Remove', () => confirmRemove(record), 'button', 'danger')
      );

      card.append(header, qty, info, actions);
      grid.appendChild(card);
    });
  }

  function renderForm(record = null) {
    view = 'form';
    container.replaceChildren();

    const back = el('button', record ? '← Back to Resources' : '← Back to Resources');
    back.className = 'back-link';
    back.addEventListener('click', renderList);
    container.appendChild(back);

    heading(
      container,
      record ? 'Edit Resource' : 'Add Resource',
      'Enter the resource details below.'
    );

    const formCard = el('div');
    formCard.className = 'form-card';

    const form = el('form');
    form.noValidate = true;

    const type        = makeField(form, 'Resource type', 'type', record?.type || 'Water',
      'select', ['Water', 'Food', 'Medicine', 'Transportation', 'Shelter']);
    const description = makeField(form, 'Description', 'description', record?.description || '');
    const quantity    = makeField(form, 'Quantity', 'quantity', record?.quantity ?? '', 'number');
    quantity.min  = '1';
    quantity.step = '1';
    const unit     = makeField(form, 'Unit (e.g. bottles, kits, vehicles)', 'unit', record?.unit || '');
    const location = makeField(form, 'Location', 'location', record?.location || '');
    const contact  = makeField(form, 'Contact', 'contact', record?.contact || '');

    const actions = el('div');
    actions.className = 'form-actions';
    const submit = btn(record ? 'Save Changes' : 'Save Resource', () => {}, 'submit', 'primary');
    const cancel = btn('Cancel', renderList, 'button', 'secondary');
    actions.append(submit, cancel);
    form.appendChild(actions);

    form.addEventListener('submit', async event => {
      event.preventDefault();
      const data = {
        type:        type.value,
        description: description.value.trim(),
        quantity:    quantity.value === '' ? '' : Number(quantity.value),
        unit:        unit.value.trim(),
        location:    location.value.trim(),
        contact:     contact.value.trim()
      };
      if (record) {
        data.id        = record.id;
        data.status    = record.status;
        data.timestamp = record.timestamp;
      }
      try {
        await saveResource(data);
        toast.show(record ? 'Resource updated.' : 'Resource added.', 'success');
        view = 'list';
        await load();
      } catch (error) {
        if (error instanceof ValidationError) showFieldErrors(form, error.fields);
        else toast.show(errorText(error), 'error');
      }
    });

    formCard.appendChild(form);
    container.appendChild(formCard);
  }

  function confirmRemove(record) {
    modal.open({
      title: 'Remove resource?',
      body: `Remove "${record.description}"? This cannot be undone.`,
      actions: [
        { label: 'Cancel', onClick: () => modal.close() },
        { label: 'Remove resource', type: 'danger', onClick: async () => {
          modal.close();
          try {
            await deleteResource(record.id);
            toast.show('Resource removed.', 'success');
            await load();
          } catch (error) {
            toast.show(errorText(error), 'error');
          }
        }}
      ]
    });
  }

  const handleChange = event => {
    if (event?.store === 'resources' && view === 'list') load();
  };

  on('data:changed', handleChange);
  load();
  return () => off('data:changed', handleChange);
}
