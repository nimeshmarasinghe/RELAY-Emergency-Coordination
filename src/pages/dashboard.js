
import { getAll } from '../services/storageService.js';
import { on, off } from '../eventBus.js';
import { render as renderChart } from '../components/chart.js';
import { el, dateText, badge } from './pageHelpers.js';

const SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
const RESOURCE_TYPES = ['Water', 'Food', 'Medicine', 'Transportation', 'Shelter'];

export function init(container) {
  if (!container) throw new Error('Dashboard container was not provided.');

  let disposed = false;
  let refreshVersion = 0;

  container.innerHTML = `
    <section class="dashboard-page">
      <header class="page-header" style="border-bottom:1px solid var(--c-border);margin-bottom:var(--sp-7);padding-bottom:var(--sp-5);">
        <div class="page-header-text">
          <h1>RELAY Dashboard</h1>
          <p>Live operational overview for your coordination area</p>
        </div>
      </header>

      <div class="stat-grid" aria-label="Summary statistics">
        <div class="stat-card" id="stat-incidents">
          <div class="stat-card-label">Open Incidents</div>
          <div class="stat-card-value" id="dashboard-open-incidents">—</div>
          <div class="stat-card-sub" id="dash-incident-sub"></div>
        </div>
        <div class="stat-card" id="stat-resources">
          <div class="stat-card-label">Available Resources</div>
          <div class="stat-card-value" id="dashboard-available-resources">—</div>
          <div class="stat-card-sub" id="dash-resource-sub"></div>
        </div>
        <div class="stat-card" id="stat-requests">
          <div class="stat-card-label">Open Requests</div>
          <div class="stat-card-value" id="dashboard-open-requests">—</div>
          <div class="stat-card-sub" id="dash-request-sub"></div>
        </div>
      </div>

      <p id="dashboard-empty-state" role="status" hidden
         style="padding:var(--sp-5);text-align:center;color:var(--c-text-muted);font-size:var(--text-sm);">
        No incidents have been recorded.
      </p>

      <div class="chart-grid">
        <div id="dashboard-severity-chart"></div>
        <div id="dashboard-resource-chart"></div>
      </div>

      <section id="dashboard-recent" aria-label="Recent activity" style="margin-top:var(--sp-7);">
        <h2 class="section-title">Recent incidents</h2>
        <div id="dashboard-recent-list"></div>
      </section>
    </section>
  `;

  const openIncidentsEl    = container.querySelector('#dashboard-open-incidents');
  const availResourcesEl   = container.querySelector('#dashboard-available-resources');
  const openRequestsEl     = container.querySelector('#dashboard-open-requests');
  const incidentSubEl      = container.querySelector('#dash-incident-sub');
  const resourceSubEl      = container.querySelector('#dash-resource-sub');
  const requestSubEl       = container.querySelector('#dash-request-sub');
  const emptyState         = container.querySelector('#dashboard-empty-state');
  const severityChart      = container.querySelector('#dashboard-severity-chart');
  const resourceChart      = container.querySelector('#dashboard-resource-chart');
  const recentList         = container.querySelector('#dashboard-recent-list');

  const SEV_COLOURS = {
    Critical: '#c0392b',
    High:     '#d4572e',
    Medium:   '#b8860b',
    Low:      '#2e7d32',
  };

  async function refresh() {
    const version = ++refreshVersion;

    try {
      const [incidents, resources, requests] = await Promise.all([
        getAll('incidents'),
        getAll('resources'),
        getAll('requests'),
      ]);

      if (disposed || version !== refreshVersion) return;

      const activeIncidents   = incidents.filter(i => i.status === 'Open');
      const criticalCount     = activeIncidents.filter(i => i.severity === 'Critical').length;
      const availResources    = resources.filter(r => r.status === 'Available');
      const openRequests      = requests.filter(r => r.status === 'Open');

      openIncidentsEl.textContent = String(activeIncidents.length);
      openIncidentsEl.className   = 'stat-card-value' + (criticalCount > 0 ? ' critical' : '');
      incidentSubEl.textContent   = criticalCount > 0
        ? `${criticalCount} critical`
        : activeIncidents.length > 0 ? 'None critical' : 'All clear';

      availResourcesEl.textContent = String(availResources.length);
      availResourcesEl.className   = 'stat-card-value positive';
      resourceSubEl.textContent    = `of ${resources.length} total registered`;

      openRequestsEl.textContent   = String(openRequests.length);
      openRequestsEl.className     = 'stat-card-value' + (openRequests.length > 0 ? ' warning' : '');
      requestSubEl.textContent     = openRequests.length > 0 ? 'awaiting resources' : 'None pending';

      emptyState.hidden = activeIncidents.length !== 0;

      // Severity chart
      const severityData = SEVERITIES.map(severity => ({
        label: severity,
        value: incidents.filter(i => i.severity === severity).length,
      }));

      renderChart(severityChart, severityData, {
        title: 'Incidents by Severity',
        color: '#d4572e',
      });

      // Resource chart
      const resourceData = RESOURCE_TYPES.map(type => ({
        label: type,
        value: resources.filter(r => r.type === type).length,
      }));

      renderChart(resourceChart, resourceData, {
        title: 'Resources by Type',
        color: '#0d7a68',
      });

      // Recent incidents
      renderRecentIncidents(activeIncidents);

    } catch (error) {
      console.error('Dashboard refresh failed:', error);
      if (!disposed) {
        emptyState.hidden = false;
        emptyState.textContent = 'Dashboard data could not be loaded. Please try again.';
      }
    }
  }

  function renderRecentIncidents(incidents) {
    recentList.replaceChildren();

    const recent = incidents
      .slice()
      .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))
      .slice(0, 5);

    if (!recent.length) {
      const empty = el('p', 'No recent incidents.');
      empty.style.cssText = 'color:var(--c-text-muted);font-size:var(--text-sm);padding:var(--sp-4) 0;';
      recentList.appendChild(empty);
      return;
    }

    const list = el('div');
    list.style.cssText = 'display:flex;flex-direction:column;gap:var(--sp-3);';

    recent.forEach(incident => {
      const row = document.createElement('div');
      row.style.cssText = `
        display:flex;
        align-items:center;
        justify-content:space-between;
        gap:var(--sp-4);
        padding:var(--sp-4) var(--sp-5);
        background:var(--c-surface);
        border:1px solid var(--c-border);
        border-left:4px solid ${SEV_COLOURS[incident.severity] || 'var(--c-border)'};
        border-radius:var(--r-lg);
        flex-wrap:wrap;
        box-shadow:var(--shadow-xs);
      `;

      const main = el('div');
      main.style.cssText = 'flex:1;min-width:0;';

      const title = el('div', incident.title);
      title.style.cssText = 'font-size:var(--text-sm);font-weight:700;color:var(--c-navy);margin-bottom:2px;';

      const sub = el('div', `${incident.location} · ${dateText(incident.timestamp)}`);
      sub.style.cssText = 'font-size:var(--text-xs);color:var(--c-text-muted);';

      main.append(title, sub);

      const badgeEl = badge(incident.severity);
      badgeEl.style.flexShrink = '0';

      const link = document.createElement('a');
      link.href = '#incidents';
      link.style.cssText = 'font-size:var(--text-xs);font-weight:600;color:var(--c-teal);flex-shrink:0;';
      link.textContent = 'View →';

      row.append(main, badgeEl, link);
      list.appendChild(row);
    });

    recentList.appendChild(list);
  }

  function handleDataChanged(event) {
    if (
      event?.store === 'incidents' ||
      event?.store === 'resources' ||
      event?.store === 'requests'
    ) {
      refresh();
    }
  }

  on('data:changed', handleDataChanged);
  refresh();

  return () => {
    disposed = true;
    off('data:changed', handleDataChanged);
    container.replaceChildren();
  };
}
