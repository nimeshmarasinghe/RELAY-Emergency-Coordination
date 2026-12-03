/**
 * pageHelpers.js
 *
 * Shared DOM-building utilities used by all six page controllers.
 * Styling uses CSS classes from index.html rather than inline styles.
 * Business logic is untouched.
 */

export function el(tag, text = '', className = '') {
  const item = document.createElement(tag);
  if (text !== undefined && text !== null) item.textContent = String(text);
  if (className) item.className = className;
  return item;
}

/**
 * Primary action button (teal, default).
 * Pass type='submit' for form submission buttons.
 * Pass variant='secondary' | 'ghost' | 'danger' for alternate styles.
 */
export function btn(text, handler, type = 'button', variant = 'primary') {
  const item = el('button', text);
  item.type = type;
  item.className = `btn btn-${variant}`;
  if (handler) item.addEventListener('click', handler);
  return item;
}

/**
 * Render a page header with title and optional subtitle into container.
 * Optionally accepts action buttons element to show alongside the title.
 */
export function heading(container, title, subtitle = '', actions = null) {
  const header = el('header');
  header.className = 'page-header';

  const textBlock = el('div');
  textBlock.className = 'page-header-text';

  const h = el('h1', title);
  textBlock.appendChild(h);

  if (subtitle) {
    const p = el('p', subtitle);
    textBlock.appendChild(p);
  }

  header.appendChild(textBlock);

  if (actions) {
    header.appendChild(actions);
  }

  container.appendChild(header);
}

/**
 * Build a labelled form field and append it to form.
 * Returns the control element.
 */
export function makeField(form, labelText, name, value = '', type = 'text', options = null) {
  const wrapper = el('div');
  wrapper.className = 'form-field';

  const label = el('label', labelText);
  label.htmlFor = `field-${name}`;

  let control;
  if (options) {
    control = el('select');
    options.forEach(option => {
      const opt = el('option', option);
      opt.value = option;
      control.appendChild(opt);
    });
  } else if (type === 'textarea') {
    control = el('textarea');
    control.rows = 4;
  } else {
    control = el('input');
    control.type = type;
  }

  control.id = `field-${name}`;
  control.name = name;
  control.value = value ?? '';

  const error = el('small');
  error.className = 'field-error';
  error.dataset.fieldError = name;
  error.setAttribute('role', 'alert');

  wrapper.append(label, control, error);
  form.appendChild(wrapper);
  return control;
}

export function showFieldErrors(form, fields = {}) {
  form.querySelectorAll('[data-field-error]').forEach(item => item.textContent = '');
  form.querySelectorAll('.has-error').forEach(item => item.classList.remove('has-error'));

  const names = Object.keys(fields || {});
  names.forEach(name => {
    const error = form.querySelector(`[data-field-error="${name}"]`);
    if (error) error.textContent = fields[name];
    const control = form.elements.namedItem(name);
    if (control) control.classList.add('has-error');
  });

  const first = names.map(name => form.elements.namedItem(name)).find(Boolean);
  if (first) first.focus();
}

/** Generic white card container */
export function card() {
  const item = el('article');
  item.className = 'relay-card';
  return item;
}

/**
 * Status/type badge.
 * Automatically picks a CSS class based on the text value.
 * Falls back to badge-default if no match.
 */
export function badge(text, _legacyColour = null) {
  const item = el('span', text);
  const cls = badgeClass(text);
  item.className = `badge ${cls}`;
  return item;
}

function badgeClass(text) {
  const t = (text || '').toLowerCase().replace(/\s+/g, '');
  const map = {
    critical:       'badge-critical',
    high:           'badge-high',
    medium:         'badge-medium',
    low:            'badge-low',
    urgent:         'badge-urgent',
    open:           'badge-open',
    closed:         'badge-closed',
    available:      'badge-available',
    unavailable:    'badge-unavailable',
    fulfilled:      'badge-fulfilled',
    water:          'badge-water',
    food:           'badge-food',
    medicine:       'badge-medicine',
    transportation: 'badge-transportation',
    shelter:        'badge-shelter',
  };
  return map[t] || 'badge-default';
}

export function dateText(timestamp) {
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? 'Date unavailable' :
    date.toLocaleString(undefined, {
      day: 'numeric', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
}

export function emptyMessage(text) {
  const div = el('div');
  div.className = 'empty-state';
  const p = el('p', text);
  div.appendChild(p);
  return div;
}

export function errorText(error) {
  return error?.message || 'Something went wrong. Please try again.';
}
