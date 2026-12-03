
import { openDB, get, put } from './db.js';
import { startRouter } from './router.js';
import { seed } from './demoData.js';
import { init as initNav } from './components/nav.js';
import { init as initStatusBar } from './components/statusBar.js';
import * as toast from './components/toast.js';
import { init as initTheme } from './theme.js';
import { init as initDashboard } from './pages/dashboard.js';
import { init as initResources } from './pages/resources.js';
import { init as initAnnouncements } from './pages/announcements.js';
import { init as initIncidents } from './pages/incidents.js';
import { init as initMatching } from './pages/matching.js';
import { init as initQrExchange } from './pages/qrExchange.js';

const dashboardController = { init: initDashboard };

const routes = {
  '#dashboard':     dashboardController,
  '#incidents':     { init: initIncidents },
  '#announcements': { init: initAnnouncements },
  '#resources':     { init: initResources },
  '#matching':      { init: initMatching },
  '#qr':            { init: initQrExchange }
};

const DEMO_NOTICE =
  'RELAY is loaded with sample data for demonstration purposes. It does not replace emergency services.';

function showMessage(message, isError = false) {
  const container = document.getElementById('app-content');
  if (!container) { console.error(message); return; }

  const notice = document.createElement('div');
  notice.setAttribute('role', isError ? 'alert' : 'status');
  notice.className = `app-banner ${isError ? 'error' : 'warning'}`;

  const text = document.createElement('p');
  text.textContent = message;
  text.style.flex = '1';
  text.style.margin = '0';
  notice.appendChild(text);
  container.replaceChildren(notice);
}

function showWarning(message) {
  const container = document.getElementById('connectivity-bar');
  if (!container) { console.warn(message); return; }

  const warning = document.createElement('div');
  warning.setAttribute('role', 'status');
  warning.style.cssText = 'display:flex;align-items:center;gap:8px;padding:0 12px;';

  const text = document.createElement('span');
  text.textContent = message;
  text.style.fontSize = 'var(--text-xs)';

  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = '×';
  close.setAttribute('aria-label', 'Dismiss warning');
  close.style.cssText = 'background:none;border:none;color:inherit;cursor:pointer;font-size:1rem;opacity:0.75;';
  close.addEventListener('click', () => warning.remove());

  warning.append(text, close);
  container.appendChild(warning);
}

function checkCapabilities() {
  if (!('indexedDB' in window)) {
    showMessage('RELAY cannot run because this browser does not support IndexedDB.', true);
    return false;
  }
  if (!('serviceWorker' in navigator)) {
    console.warn('Service workers are not supported.');
  }
  return true;
}

async function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) {
    showWarning('Offline caching is unavailable. RELAY will continue without it.');
    return;
  }
  try {
    const registration = await navigator.serviceWorker.register('../sw.js');
    console.info('RELAY service worker registered:', registration.scope);
  } catch (error) {
    console.error('Service worker registration failed:', error);
    showWarning('Offline caching could not be enabled in this browser session.');
  }
}

async function initializeDemoData() {
  const seeded = await get('meta', 'seeded');
  if (!seeded) {
    await seed();
    await put('meta', { key: 'seeded', value: true });
    console.info('RELAY demonstration data seeded.');
  }
}

async function showDemoNotice() {
  const dismissed = await get('meta', 'demoNoticeDismissed');
  if (dismissed?.value === true) return;

  const container = document.getElementById('app-content');

  const notice = document.createElement('div');
  notice.setAttribute('role', 'status');
  notice.className = 'demo-notice';

  const message = document.createElement('p');
  message.textContent = DEMO_NOTICE;

  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Dismiss';
  close.setAttribute('aria-label', 'Dismiss demonstration data notice');

  close.addEventListener('click', async () => {
    try {
      await put('meta', { key: 'demoNoticeDismissed', value: true });
      notice.remove();
    } catch (error) {
      console.error('Could not save notice dismissal:', error);
      toast.show('Could not save your notice preference.', 'error');
    }
  });

  notice.append(message, close);
  container.prepend(notice);
}

async function initializeApp() {
  if (!checkCapabilities()) return;

  // Initialize theme system first (before any rendering)
  initTheme();

  try {
    await openDB();
    await initializeDemoData();

    const appContent   = document.getElementById('app-content');
    const navContainer = document.getElementById('app-nav');
    const statusContainer = document.getElementById('connectivity-bar');

    if (!appContent || !navContainer || !statusContainer) {
      throw new Error('One or more required application containers are missing.');
    }

    const routeContent = document.createElement('div');
    routeContent.id = 'route-content';
    appContent.appendChild(routeContent);

    await showDemoNotice();

    initNav(navContainer);
    initStatusBar(statusContainer);

    await registerServiceWorker();

    startRouter(routes, routeContent);

    const loadingIndicator = document.getElementById('app-loading');
    if (loadingIndicator) loadingIndicator.remove();

    console.info('RELAY application initialized.');
  } catch (error) {
    console.error('RELAY initialization failed:', error);
    showMessage('RELAY could not start. Please refresh the page and try again.', true);
  }
}

window.addEventListener('unhandledrejection', (event) => {
  console.error('Unhandled application error:', event.reason);
  const message = event.reason?.message || String(event.reason);
  toast.show(message, 'error');
});

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeApp, { once: true });
} else {
  initializeApp();
}
