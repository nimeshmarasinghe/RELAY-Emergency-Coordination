/**
 * router.js
 *
 * Hash-based client-side router for RELAY. Listens to the browser's
 * `hashchange` event and the initial `load` event, then maps the current
 * URL hash to a registered page controller and mounts it.
 *
 * Design contract (design.md §4.2):
 *   - Listens to `hashchange` and the initial `load` event.
 *   - Maps hash fragments to page controllers.
 *   - Calls `controller.init(container)` on navigation.
 *   - Clears the content container before mounting the new page.
 *   - Defaults to `#dashboard` when the hash is empty or unrecognised.
 *
 * Page controller contract:
 *   Each value in the `routes` map must be an object with:
 *     init(container: HTMLElement) → Function | void
 *   `init` receives the content container, renders its page into it, and
 *   MAY return a cleanup function. The router calls the cleanup function
 *   before unmounting the page (before the next `init` runs).
 *
 * Usage (from main.js):
 *   startRouter(
 *     { '#dashboard': dashboard, '#incidents': incidents, ... },
 *     document.getElementById('app-content')
 *   );
 *
 * Exported API
 * ────────────
 *   startRouter(routes, container)   → void
 *     routes    — Object mapping hash strings to page controller modules.
 *     container — The HTMLElement that page controllers render into.
 */

const DEFAULT_HASH = '#dashboard';

/**
 * Start the router. Registers event listeners for `hashchange` and
 * the initial `load`, then immediately triggers navigation to the
 * current hash (or the default).
 *
 * Calling `startRouter` more than once replaces the previous listener
 * set — the old listeners are removed so only one router is active.
 *
 * @param {Object.<string, { init: function }>} routes
 *   Map of hash string → page controller. Keys must include the leading
 *   `#` character (e.g. `'#dashboard'`).
 * @param {HTMLElement} container
 *   The DOM element that page controllers render into. Its `innerHTML`
 *   is cleared before each new controller mounts.
 */
function startRouter(routes, container) {
  if (typeof routes !== 'object' || routes === null) {
    throw new TypeError('router: routes must be a non-null object');
  }
  if (!(container instanceof HTMLElement)) {
    throw new TypeError('router: container must be an HTMLElement');
  }

  /** Cleanup function returned by the currently mounted controller, or null. */
  let currentCleanup = null;

  /**
   * Resolve a hash string to a controller, falling back to the default.
   * Returns the controller and the hash that was actually used.
   *
   * @param {string} hash  - e.g. '#incidents' or ''
   * @returns {{ controller: object, resolvedHash: string }}
   */
  function _resolve(hash) {
    const normalised = hash && hash.startsWith('#') ? hash : DEFAULT_HASH;

    if (routes[normalised]) {
      return { controller: routes[normalised], resolvedHash: normalised };
    }

    // Unknown hash → fall back to default.
    if (routes[DEFAULT_HASH]) {
      return { controller: routes[DEFAULT_HASH], resolvedHash: DEFAULT_HASH };
    }

    // No default registered — this is a configuration error.
    throw new Error(
      `router: no controller for hash "${normalised}" and no "${DEFAULT_HASH}" fallback registered`
    );
  }

  /**
   * Unmount the current page, clear the container, mount the new page.
   *
   * @param {string} hash  - Current value of window.location.hash
   */
  function _navigate(hash) {
    // 1. Run the previous controller's cleanup, if any.
    if (typeof currentCleanup === 'function') {
      try {
        currentCleanup();
      } catch (err) {
        // A cleanup error must not block the incoming page from mounting.
        console.error('router: error in page cleanup function:', err);
      }
      currentCleanup = null;
    }

    // 2. Resolve hash → controller (falls back to #dashboard if unknown).
    let controller, resolvedHash;
    try {
      ({ controller, resolvedHash } = _resolve(hash));
    } catch (err) {
      console.error(err.message);
      return;
    }

    // 3. If the hash in the URL differs from the resolved hash (i.e. we
    //    fell back), update the URL silently so the address bar is accurate
    //    and the browser's back/forward state reflects the real page.
    if (resolvedHash !== hash) {
      history.replaceState(null, '', resolvedHash);
    }

    // 4. Clear the container. This removes the previous page's DOM,
    //    unbinds any inline event handlers on those elements, and gives
    //    the incoming controller a clean slate.
    container.innerHTML = '';

    // 5. Mount the new controller and store its cleanup return value.
    try {
      const cleanup = controller.init(container);
      currentCleanup = typeof cleanup === 'function' ? cleanup : null;
    } catch (err) {
      // Surface mount errors clearly; do not silently swallow them.
      console.error(`router: error mounting controller for "${resolvedHash}":`, err);
      // Show a minimal inline error message so the user is not left with
      // a blank screen.
      const msg = document.createElement('p');
      msg.textContent = `Page failed to load. Please try navigating again.`;
      msg.style.cssText = 'color:#ff6b2b;padding:24px;font-family:sans-serif;';
      container.appendChild(msg);
    }
  }

  // ── Event listeners ─────────────────────────────────────────────────────────

  // Store the handler reference so it can be removed if startRouter is
  // called again (prevents duplicate listeners accumulating).
  if (startRouter._hashChangeHandler) {
    window.removeEventListener('hashchange', startRouter._hashChangeHandler);
  }

  startRouter._hashChangeHandler = () => _navigate(window.location.hash);
  window.addEventListener('hashchange', startRouter._hashChangeHandler);

  // Trigger immediately for the current URL state. Use 'load' timing if the
  // DOM is not yet fully ready, or navigate right away if it already is.
  if (document.readyState === 'loading') {
    window.addEventListener('load', () => _navigate(window.location.hash), { once: true });
  } else {
    _navigate(window.location.hash);
  }
}

export { startRouter };
