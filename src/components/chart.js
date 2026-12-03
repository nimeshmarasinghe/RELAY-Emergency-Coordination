export function render(container, data, options = {}) {
  if (!container) throw new Error('Chart container was not provided.');
  if (!Array.isArray(data)) throw new TypeError('Chart data must be an array.');

  const {
    title    = 'Chart',
    labelKey = 'label',
    valueKey = 'value',
    color    = '#0d7a68',
  } = options;

  container.replaceChildren();

  const section = document.createElement('section');
  section.className = 'relay-chart';

  const heading = document.createElement('h3');
  heading.textContent = String(title);

  const chart = document.createElement('div');
  chart.className = 'relay-chart-bars';
  chart.setAttribute('role', 'list');
  chart.setAttribute('aria-label', String(title));

  const validData = data.filter((item) => (
    item &&
    typeof item[labelKey] === 'string' &&
    Number.isFinite(Number(item[valueKey])) &&
    Number(item[valueKey]) >= 0
  ));

  const maxValue = Math.max(...validData.map((item) => Number(item[valueKey])), 1);

  validData.forEach((item) => {
    const value = Number(item[valueKey]);

    const row = document.createElement('div');
    row.className = 'relay-chart-row';
    row.setAttribute('role', 'listitem');

    const label = document.createElement('span');
    label.className = 'relay-chart-label';
    label.textContent = item[labelKey];

    const track = document.createElement('div');
    track.className = 'relay-chart-track';

    const bar = document.createElement('div');
    bar.className = 'relay-chart-bar';
    bar.style.width = `${(value / maxValue) * 100}%`;
    bar.style.backgroundColor = color;
    bar.setAttribute('aria-hidden', 'true');

    const amount = document.createElement('span');
    amount.className = 'relay-chart-value';
    amount.textContent = String(value);

    track.appendChild(bar);
    row.append(label, track, amount);
    chart.appendChild(row);
  });

  if (validData.length === 0) {
    const empty = document.createElement('p');
    empty.style.cssText = 'font-size:0.75rem;color:var(--c-text-muted);';
    empty.textContent = 'No data available.';
    chart.appendChild(empty);
  }

  section.append(heading, chart);
  container.appendChild(section);
}
