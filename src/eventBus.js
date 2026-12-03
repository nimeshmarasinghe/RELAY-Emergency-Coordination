/**
 * eventBus.js
 *
 * Lightweight publish/subscribe event bus. Decouples the storage service
 * from the UI: when a record is written or deleted, storageService calls
 * emit('data:changed', { store, id }) and any page controller that
 * subscribed will re-query and re-render without polling.
 *
 * API (primary names match design.md §4.7):
 *   on(event, handler)      — register a listener
 *   off(event, handler)     — remove a listener (by reference identity)
 *   emit(event, data)       — call every listener for the event
 *
 * Aliases (alternative calling convention):
 *   subscribe(event, handler)    → on
 *   unsubscribe(event, handler)  → off
 *   publish(event, data)         → emit
 *
 * Error isolation:
 *   If a listener throws, the error is logged to the console and the
 *   remaining listeners for that event still receive the notification.
 *   This prevents one misbehaving subscriber from silently blocking others.
 */

/** @type {Object.<string, Function[]>} */
const _listeners = Object.create(null);

/**
 * Register a handler for an event.
 * Adding the same handler reference twice for the same event results in
 * it being called twice — callers are responsible for avoiding duplicates.
 *
 * @param {string}   event   - Event name, e.g. 'data:changed'
 * @param {Function} handler - Function called with (data) when event fires
 */
function on(event, handler) {
  if (typeof handler !== 'function') {
    throw new TypeError(`eventBus.on: handler must be a function, got ${typeof handler}`);
  }
  if (!_listeners[event]) {
    _listeners[event] = [];
  }
  _listeners[event].push(handler);
}

/**
 * Remove a previously registered handler for an event.
 * Uses strict reference equality (===). If the handler is not found
 * the call is a no-op — it does not throw.
 *
 * @param {string}   event   - Event name
 * @param {Function} handler - The exact function reference passed to on()
 */
function off(event, handler) {
  const list = _listeners[event];
  if (!list) return;

  const index = list.indexOf(handler);
  if (index !== -1) {
    // Replace with a shallow copy minus the removed entry so any
    // in-progress emit iteration over the original array is unaffected.
    _listeners[event] = list.filter((_, i) => i !== index);
  }
}

/**
 * Notify all handlers registered for an event.
 * Iterates over a snapshot of the listener list taken at call time,
 * so handlers added or removed during emission do not affect this call.
 * Each handler is called synchronously in registration order.
 * Errors thrown by individual handlers are caught, logged, and do not
 * prevent subsequent handlers from running.
 *
 * @param {string} event - Event name
 * @param {*}      data  - Payload passed to every handler
 */
function emit(event, data) {
  const list = _listeners[event];
  if (!list || list.length === 0) return;

  // Snapshot: safe against mutations made by handlers during iteration.
  const snapshot = list.slice();

  for (const handler of snapshot) {
    try {
      handler(data);
    } catch (err) {
      // Log but do not re-throw — other listeners must still fire.
      console.error(`eventBus: error in handler for "${event}":`, err);
    }
  }
}

// ── Aliases ───────────────────────────────────────────────────────────────────
// Provided so callers can use whichever naming convention they prefer.
// Both aliases point to the same function, so they behave identically.
const subscribe   = on;
const unsubscribe = off;
const publish     = emit;

export { on, off, emit, subscribe, unsubscribe, publish };
