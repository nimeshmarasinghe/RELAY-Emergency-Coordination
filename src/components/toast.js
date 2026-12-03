
let toastContainer = null;

export function show(message, type = 'info') {
  const validTypes = ['success', 'error', 'info'];
  if (!validTypes.includes(type)) type = 'info';

  if (!toastContainer || !document.body.contains(toastContainer)) {
    toastContainer = document.createElement('div');
    toastContainer.className = 'toast-container';
    toastContainer.setAttribute('aria-live', 'polite');
    toastContainer.setAttribute('aria-relevant', 'additions');
    document.body.appendChild(toastContainer);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');

  const messageEl = document.createElement('span');
  messageEl.textContent = String(message);

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.textContent = '×';
  closeBtn.setAttribute('aria-label', 'Dismiss notification');

  let timeoutId;

  function dismiss() {
    clearTimeout(timeoutId);
    toast.remove();
    if (toastContainer && toastContainer.children.length === 0) {
      toastContainer.remove();
      toastContainer = null;
    }
  }

  closeBtn.addEventListener('click', dismiss);
  toast.append(messageEl, closeBtn);
  toastContainer.appendChild(toast);
  timeoutId = setTimeout(dismiss, 4500);
}
