
let dialog = null;
let previouslyFocusedElement = null;
let keydownHandler = null;

export function open({ title, body, actions = [] }) {
  // Close an existing modal before opening another.
  close();

  previouslyFocusedElement = document.activeElement;

  dialog = document.createElement('dialog');
  dialog.className = 'relay-modal';
  dialog.setAttribute('role', 'dialog');
  dialog.setAttribute('aria-modal', 'true');

  const titleId = `relay-modal-title-${Date.now()}`;
  dialog.setAttribute('aria-labelledby', titleId);

  const heading = document.createElement('h2');
  heading.id = titleId;
  heading.textContent = String(title ?? '');

  const bodyContainer = document.createElement('div');
  bodyContainer.className = 'relay-modal-body';

  if (body instanceof Node) {
    bodyContainer.appendChild(body);
  } else if (body !== undefined && body !== null) {
    bodyContainer.textContent = String(body);
  }

  const actionsContainer = document.createElement('div');
  actionsContainer.className = 'relay-modal-actions';

  actions.forEach((action) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = String(action.label ?? '');

    if (action.type) {
      button.classList.add(`button-${action.type}`);
    }

    button.addEventListener('click', () => {
      if (typeof action.onClick === 'function') {
        action.onClick();
      }
    });

    actionsContainer.appendChild(button);
  });

  dialog.append(heading, bodyContainer, actionsContainer);

  keydownHandler = (event) => {
    if (!dialog || !dialog.open) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }

    if (event.key === 'Tab') {
      const focusable = dialog.querySelectorAll(
        'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'
      );

      if (focusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  };

  dialog.addEventListener('keydown', keydownHandler);
  dialog.addEventListener('close', handleNativeClose);

  document.body.appendChild(dialog);

  if (typeof dialog.showModal === 'function') {
    dialog.showModal();
  } else {
    dialog.setAttribute('open', '');
  }

  const firstFocusable = dialog.querySelector(
    'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'
  );

  if (firstFocusable) {
    firstFocusable.focus();
  } else {
    dialog.tabIndex = -1;
    dialog.focus();
  }
}

function handleNativeClose() {
  if (!dialog) return;

  dialog.removeEventListener('keydown', keydownHandler);
  dialog.removeEventListener('close', handleNativeClose);
  dialog.remove();

  dialog = null;
  keydownHandler = null;

  const elementToRestore = previouslyFocusedElement;
  previouslyFocusedElement = null;

  if (elementToRestore?.isConnected) {
    requestAnimationFrame(() => {
      elementToRestore.focus();
    });
  }
}

export function close() {
  if (!dialog) return;

  if (typeof dialog.close === 'function' && dialog.open) {
    dialog.close();
  } else {
    handleNativeClose();
  }
}
