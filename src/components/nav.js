
import { getMode, setMode } from '../theme.js';

const NAV_LINKS = [
  { label: 'Dashboard',     hash: '#dashboard' },
  { label: 'Incidents',     hash: '#incidents' },
  { label: 'Announcements', hash: '#announcements' },
  { label: 'Resources',     hash: '#resources' },
  { label: 'Matching',      hash: '#matching' },
  { label: 'QR Exchange',   hash: '#qr' },
];

const MODES = [
  { value: 'system', label: 'System' },
  { value: 'light',  label: 'Light'  },
  { value: 'dark',   label: 'Dark'   },
];

export function init(container) {
  if (!container) {
    throw new Error('Navigation container was not provided.');
  }

  const nav = document.createElement('nav');
  nav.setAttribute('aria-label', 'Section navigation');
  nav.className = 'app-navigation';

  // ── Brand ────────────────────────────────────────────────────────
  const brand = document.createElement('a');
  brand.href = '#dashboard';
  brand.className = 'nav-brand';
  brand.textContent = 'RELAY';
  brand.setAttribute('aria-label', 'RELAY — go to dashboard');
  nav.appendChild(brand);

  // ── Mobile toggle ─────────────────────────────────────────────────
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'nav-toggle';
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', 'nav-links');
  toggle.setAttribute('aria-label', 'Toggle navigation menu');
  toggle.textContent = 'Menu';
  nav.appendChild(toggle);

  // ── Links wrapper (collapsible on mobile) ─────────────────────────
  const linksWrapper = document.createElement('div');
  linksWrapper.id = 'nav-links';
  linksWrapper.className = 'nav-links-wrapper';

  NAV_LINKS.forEach(({ label, hash }) => {
    const a = document.createElement('a');
    a.href = hash;
    a.className = 'nav-link';
    a.dataset.route = hash;
    a.textContent = label;
    linksWrapper.appendChild(a);
  });

  // ── Theme selector ────────────────────────────────────────────────
  const themeLabel = document.createElement('label');
  themeLabel.htmlFor = 'theme-selector';
  themeLabel.className = 'visually-hidden';
  themeLabel.textContent = 'Appearance';

  const themeSelect = document.createElement('select');
  themeSelect.id = 'theme-selector';
  themeSelect.className = 'theme-selector';
  themeSelect.setAttribute('aria-label', 'Appearance: select light, dark, or system theme');
  themeSelect.title = 'Appearance';

  MODES.forEach(({ value, label }) => {
    const opt = document.createElement('option');
    opt.value = value;
    opt.textContent = label;
    themeSelect.appendChild(opt);
  });

  themeSelect.value = getMode();

  themeSelect.addEventListener('change', () => {
    setMode(themeSelect.value);
  });

  // Keep the selector in sync when setMode is called from elsewhere
  // by listening for the custom event we dispatch from theme.js via storage
  window.addEventListener('relay:themechange', () => {
    themeSelect.value = getMode();
  });

  linksWrapper.appendChild(themeLabel);
  linksWrapper.appendChild(themeSelect);

  nav.appendChild(linksWrapper);
  container.replaceChildren(nav);

  // ── Mobile toggle behaviour ───────────────────────────────────────
  toggle.addEventListener('click', () => {
    const isOpen = linksWrapper.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(isOpen));
    toggle.textContent = isOpen ? 'Close' : 'Menu';
  });

  // Close mobile menu when a link is clicked
  linksWrapper.addEventListener('click', (e) => {
    if (e.target.classList.contains('nav-link')) {
      linksWrapper.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.textContent = 'Menu';
    }
  });

  // ── Active link tracking ──────────────────────────────────────────
  function updateActiveLink() {
    const currentHash = window.location.hash || '#dashboard';
    nav.querySelectorAll('.nav-link').forEach((link) => {
      if (link.dataset.route === currentHash) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  window.addEventListener('hashchange', updateActiveLink);
  updateActiveLink();

  return () => {
    window.removeEventListener('hashchange', updateActiveLink);
    container.replaceChildren();
  };
}
