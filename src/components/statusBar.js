
export function init(container) {
  if (!container) {
    throw new Error('Status bar container was not provided.');
  }

  const bar = document.createElement('div');
  bar.className = 'connectivity-status';
  bar.setAttribute('role', 'status');
  bar.setAttribute('aria-live', 'polite');

  function updateStatus() {
    const isOnline = navigator.onLine;
    bar.textContent = isOnline ? 'Online' : 'Offline — working locally';
    bar.classList.toggle('online', isOnline);
    bar.classList.toggle('offline', !isOnline);
  }

  container.replaceChildren(bar);

  window.addEventListener('online', updateStatus);
  window.addEventListener('offline', updateStatus);
  updateStatus();

  return () => {
    window.removeEventListener('online', updateStatus);
    window.removeEventListener('offline', updateStatus);
    container.replaceChildren();
  };
}
