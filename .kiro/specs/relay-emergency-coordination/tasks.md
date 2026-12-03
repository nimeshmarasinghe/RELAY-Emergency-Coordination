# Tasks - RELAY Emergency Coordination

Tasks are organised in dependency order. Complete each group before moving to the next group that depends on it. Groups 3-10 can be worked in parallel once Group 2 is complete.

---

## Group 1 - Project Scaffold

- [x] Task 1.1: Create the directory structure and static entry point
  - **What to build:** Create all directories from the design file structure. Add `public/index.html` as the app shell: a single HTML page with a `<head>` (charset, viewport, theme-color, manifest link, title), an empty `<nav id="app-nav">`, a `<div id="connectivity-bar">`, a `<main id="app-content">` container, and a `<script type="module" src="../src/main.js">` tag. Add a minimal CSS reset and the three design-system colours (`--colour-bg: #0d1b2a`, `--colour-accent: #1db9a0`, `--colour-alert: #ff6b2b`) as CSS custom properties in a `<style>` block.
  - **Accepts when:**
    - Opening `index.html` in a browser shows a dark navy page with no console errors.
    - The DOM contains `#app-nav`, `#connectivity-bar`, and `#app-content`.
    - The CSS custom properties are declared on `:root`.
  - **Files:** `public/index.html`
  - **Depends on:** none

- [x] Task 1.2: Download and vendor the QR libraries
  - **What to build:** Download `qrcode.min.js` (davidshimjs/qrcodejs or equivalent, MIT licence) and `jsQR.min.js` and place them in `public/vendor/`. Add both as `<script>` tags in `index.html` before the module entry point so `QRCode` and `jsQR` are available as globals.
  - **Accepts when:**
    - Both files exist under `public/vendor/`.
    - `typeof QRCode !== 'undefined'` is true in the browser console after loading `index.html`.
    - `typeof jsQR !== 'undefined'` is true in the browser console.
  - **Files:** `public/vendor/qrcode.min.js`, `public/vendor/jsQR.min.js`, `public/index.html`
  - **Depends on:** Task 1.1

- [x] Task 1.3: Create the PWA manifest and app icons
  - **What to build:** Create `public/manifest.json` with `name` ("RELAY Emergency Coordination"), `short_name` ("RELAY"), `start_url` ("/"), `display` ("standalone"), `background_color` ("#0d1b2a"), `theme_color` ("#1db9a0"), and an `icons` array referencing `icons/icon-192.png` and `icons/icon-512.png`. Create both PNG icons (a solid teal square with a white "R" lettermark is sufficient). Confirm the manifest link in `index.html` is correct.
  - **Accepts when:**
    - Chrome DevTools Application tab shows the app name and icons without manifest errors.
    - Both icon files load without 404s.
  - **Files:** `public/manifest.json`, `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/index.html`
  - **Depends on:** Task 1.1

---

## Group 2 - Infrastructure

- [x] Task 2.1: Implement eventBus.js
  - **What to build:** Implement a module that exports `on(event, handler)`, `off(event, handler)`, and `emit(event, data)`. Use a plain object as the internal listener map. `emit` calls all registered handlers for the event synchronously with `data`. `off` removes a specific handler reference by identity.
  - **Accepts when:**
    - A handler registered with `on` is called when `emit` fires the same event name.
    - A handler removed with `off` is not called on subsequent `emit` calls for that event.
    - Emitting an event with no registered listeners does not throw.
  - **Files:** `src/eventBus.js`
  - **Depends on:** none

- [x] Task 2.2: Implement db.js - IndexedDB wrapper
  - **What to build:** Implement a module that opens database `relay-db` version 1. The `onupgradeneeded` handler creates five object stores: `incidents` (keyPath `id`), `announcements` (keyPath `id`), `resources` (keyPath `id`), `requests` (keyPath `id`), and `meta` (keyPath `key`). Create indexes: on `incidents` for `status` and `severity`; on `resources` for `type` and `status`; on `requests` for `status`. Export an async `openDB()` that resolves with the db instance. Export `get(store, id)`, `getAll(store)`, `put(store, record)`, `remove(store, id)`, and `getAllWhere(store, indexName, value)` - all returning Promises that reject on transaction error.
  - **Accepts when:**
    - `put('incidents', { id: 'x', title: 'Test' })` then `get('incidents', 'x')` resolves with the same object.
    - `getAll('incidents')` resolves with an array (empty on a fresh database).
    - A transaction error (simulated) rejects the Promise rather than throwing synchronously.
  - **Files:** `src/db.js`
  - **Depends on:** none

- [x] Task 2.3: Implement storageService.js - validation and CRUD
  - **What to build:** Implement a module wrapping `db.js` with field validation before every write. Export `ValidationError` (extends `Error`, has a `fields` property: `{ fieldName: errorMessage }`) and `StorageError` (extends `Error`). Implement typed save methods: `saveIncident`, `saveAnnouncement`, `saveResource`, `saveRequest`. Implement update methods: `updateIncidentStatus(id, status)`, `updateResourceStatus(id, status)`, `fulfillRequest(requestId, resourceId)` (atomically sets resource to Unavailable and request to Fulfilled). Implement `deleteResource(id)`. Implement `getAll(store)` and `get(store, id)` pass-throughs. Validation rules: required text fields must be non-empty after trim; enum fields must exactly match their allowed value sets; quantity must be a finite positive integer. Each save auto-generates `id` via `crypto.randomUUID()` and sets `timestamp` to `Date.now()`. After every successful write or delete, call `eventBus.emit('data:changed', { store, id })`.
  - **Accepts when:**
    - `saveIncident({ title: '' })` throws `ValidationError` with `fields.title` set.
    - `saveIncident({ severity: 'Extreme' })` throws `ValidationError` with `fields.severity` set.
    - `saveResource({ quantity: 0 })` throws `ValidationError` with `fields.quantity` set.
    - A fully valid `saveIncident` call resolves and the eventBus emits `data:changed`.
    - `fulfillRequest` only persists if both the resource and request writes succeed.
  - **Files:** `src/services/storageService.js`
  - **Depends on:** Task 2.1, Task 2.2

- [x] Task 2.4: Implement router.js - hash-based client-side router
  - **What to build:** Implement a module exporting `startRouter(routes, container)` where `routes` maps hash strings (e.g., `'#dashboard'`) to page controller modules. Listen to `load` and `hashchange`. On each navigation: resolve the current hash to a controller; call any cleanup function returned by the previous controller; clear `container.innerHTML`; call `controller.init(container)` and store its return value as the next cleanup function. Default to `#dashboard` when the hash is empty or unrecognised.
  - **Accepts when:**
    - Navigating to `#incidents` clears the content area and calls the incidents controller.
    - Returning to a previous page clears the previous page's content first.
    - An unrecognised hash routes to the dashboard.
  - **Files:** `src/router.js`
  - **Depends on:** none

- [x] Task 2.5: Implement main.js - app entry point
  - **What to build:** Implement the bootstrap sequence: (1) Check `'indexedDB' in window` - if false, render a full-screen error message in `#app-content` and halt all further execution. (2) Check `'serviceWorker' in navigator` - if false, append a dismissible warning banner to `#connectivity-bar`. (3) Call `openDB()`. (4) Check `meta.seeded` via `db.get('meta', 'seeded')` - if not set, run the demo data seed then write `{ key: 'seeded', value: true }` to the meta store. (5) Show the Demo_Data notice banner inside `#app-content` before the router mounts, using the exact text: "This application is loaded with sample data for demonstration purposes. RELAY does not replace emergency services." (6) Mount nav into `#app-nav`. (7) Mount statusBar into `#connectivity-bar`. (8) Start the router. (9) Attach a global `unhandledrejection` handler that calls `toast.show(message, 'error')`.
  - **Accepts when:**
    - The app loads without console errors in a browser that supports both APIs.
    - Blocking IndexedDB (via browser settings or a stub) shows the full-screen error and stops execution.
    - The Demo_Data notice banner is visible on first launch.
    - The banner is not shown on subsequent loads (`meta.seeded` already set).
  - **Files:** `src/main.js`
  - **Depends on:** Task 2.2, Task 2.3, Task 2.4, Task 3.1, Task 3.2, Task 3.3, Task 4.1

- [x] Task 2.6: Implement sw.js - cache-first service worker
  - **What to build:** Implement the service worker with three event handlers. `install`: open cache `relay-v1`, add all app shell assets to it (`/index.html`, `/manifest.json`, `/icons/icon-192.png`, `/icons/icon-512.png`, `/vendor/qrcode.min.js`, `/vendor/jsQR.min.js`, and all JS source files), then call `skipWaiting()`. `activate`: delete any cache with a name other than `relay-v1`, then call `clients.claim()`. `fetch`: respond from cache if present; otherwise fetch from network, cache a clone of the response, and return the response; if the network fetch fails, return a minimal inline HTML fallback page. Register the service worker from `main.js` after the database opens.
  - **Accepts when:**
    - After first load, disabling the network in DevTools and hard-reloading still serves the app from the service worker.
    - DevTools Application - Cache Storage shows `relay-v1` containing all listed assets.
    - Changing the cache name to `relay-v2` causes `relay-v1` to be deleted on next activation.
  - **Files:** `sw.js`, `src/main.js`
  - **Depends on:** Task 2.5

---

## Group 3 - Shared Components

- [x] Task 3.1: Implement nav.js - persistent navigation
  - **What to build:** Implement a module exporting `init(container)` that renders a `<nav>` with six links: Dashboard (`#dashboard`), Incidents (`#incidents`), Announcements (`#announcements`), Resources (`#resources`), Matching (`#matching`), QR Exchange (`#qr`). Mark the link matching the current hash with an `aria-current="page"` attribute and a visible active style. Listen to `hashchange` to update the active link. All links must be keyboard-reachable (they are native `<a>` elements).
  - **Accepts when:**
    - All six navigation links render on every page.
    - The active link updates when the hash changes.
    - Tabbing through the nav reaches every link.
  - **Files:** `src/components/nav.js`
  - **Depends on:** none

- [x] Task 3.2: Implement statusBar.js - connectivity indicator
  - **What to build:** Implement a module exporting `init(container)` that renders a persistent `<div>` showing the current online/offline state. Listen to `window.online` and `window.offline` events and update the bar's text and CSS class immediately. The bar must always be visible (not toggled) - it changes appearance, not presence. Use `aria-live="polite"` so changes are announced to screen readers.
  - **Accepts when:**
    - The bar shows "Online" when the device has network access.
    - The bar shows "Offline" within 3 seconds of losing connectivity (tested via DevTools network throttle set to Offline).
    - The bar shows "Online" again within 3 seconds of restoring connectivity.
  - **Files:** `src/components/statusBar.js`
  - **Depends on:** none

- [x] Task 3.3: Implement toast.js - notification messages
  - **What to build:** Implement a module exporting `show(message, type)` where `type` is `'success'`, `'error'`, or `'info'`. Render a fixed-position notification at the bottom of the screen. Auto-dismiss after 4 seconds. Include a manual close button. The container must have `aria-live="polite"` so notifications are announced to screen readers. Use `textContent` for the message text to prevent XSS.
  - **Accepts when:**
    - Calling `toast.show('Saved', 'success')` displays a visible notification.
    - The notification disappears after 4 seconds without user action.
    - The manual close button removes the notification immediately.
    - The `aria-live` region is present in the DOM.
  - **Files:** `src/components/toast.js`
  - **Depends on:** none

- [x] Task 3.4: Implement modal.js - confirmation and preview dialogs
  - **What to build:** Implement a module exporting `open({ title, body, actions })` and `close()`. Render a native `<dialog>` element. `title` is a string; `body` is a DOM node or HTML string rendered safely (use `textContent` for string bodies, or append a provided DOM node directly); `actions` is an array of `{ label, type, onClick }` objects rendered as `<button>` elements. Trap focus within the dialog while open (cycle Tab through focusable children). Close on Escape key. Return focus to the trigger element on close. Use `role="dialog"`, `aria-labelledby`, and `aria-modal="true"`.
  - **Accepts when:**
    - Opening a modal shows the dialog with the provided title and body.
    - Pressing Escape closes the modal.
    - Pressing Tab cycles focus only within the dialog while it is open.
    - Focus returns to the element that triggered the modal after it closes.
  - **Files:** `src/components/modal.js`
  - **Depends on:** none

- [x] Task 3.5: Implement chart.js - canvas bar charts
  - **What to build:** Implement a module exporting `render(canvas, { labels, values, colors })` that draws a bar chart using the Canvas 2D API. Each bar is labelled below the x-axis with its `labels` entry and coloured with the corresponding `colors` entry. Scale bar heights proportionally to the maximum value. Draw a y-axis with a reasonable number of grid lines. No external charting library.
  - **Accepts when:**
    - Calling `render(canvas, { labels: ['Low','High'], values: [3,7], colors: ['#1db9a0','#ff6b2b'] })` draws two bars on the canvas.
    - Labels appear below each bar.
    - Bars with value 0 render with zero height and are still labelled.
  - **Files:** `src/components/chart.js`
  - **Depends on:** none

---

## Group 4 - Demo Data and Seeding

- [x] Task 4.1: Implement demoData.js - seed data and seeding logic
  - **What to build:** Implement a module exporting a `seed()` async function that calls `storageService` save methods to write: at least 5 incidents (spanning all four severity levels, mix of Open and Closed statuses), at least 3 announcements (spanning at least 3 of the 4 priority levels), and at least 8 resources (spanning all 5 resource types, all with status Available). All seed records must pass the same validation as user-entered records - use realistic but clearly fictional data (location names, contact details) so the demo context is obvious.
  - **Accepts when:**
    - Calling `seed()` on a fresh database results in at least 5 incidents, 3 announcements, and 8 resources in IndexedDB.
    - Each severity level (Low, Medium, High, Critical) is represented by at least one incident.
    - Each resource type (Water, Food, Medicine, Transportation, Shelter) is represented by at least one resource.
    - Calling `seed()` a second time does not duplicate records (the `meta.seeded` guard in `main.js` prevents this, but the seed function itself should not error on a populated database).
  - **Files:** `src/demoData.js`
  - **Depends on:** Task 2.3

---

## Group 5 - Dashboard Page

- [x] Task 5.1: Implement dashboard.js - summary counts and charts
  - **What to build:** Implement `init(container)` for the dashboard page. Render: (1) Three stat cards showing count of active (Open) incidents, count of Available resources, count of Open requests. (2) A bar chart of incidents grouped by severity (Low/Medium/High/Critical) using `chart.js`. (3) A bar chart of resources grouped by type (Water/Food/Medicine/Transportation/Shelter) using `chart.js`. (4) If no active incidents exist, display the empty-state message "No incidents have been recorded." Subscribe to `eventBus 'data:changed'` events for the `incidents`, `resources`, and `requests` stores and re-query and re-render the counts and charts when any change fires. Return a cleanup function that unsubscribes all handlers.
  - **Accepts when:**
    - The three stat counts render with correct values on load.
    - Both charts render with labelled bars.
    - Creating or deleting an incident (in another tab or via the console) updates the count without a page reload.
    - The empty-state message appears when no active incidents exist.
  - **Files:** `src/pages/dashboard.js`
  - **Depends on:** Task 2.3, Task 3.5, Task 4.1

---

## Group 6 - Incidents Page

- [x] Task 6.1: Implement incidents list view with filters
  - **What to build:** Implement the incidents list in `incidents.js`. Fetch all incidents from `storageService`. Render each as a card showing title, location, severity badge (colour-coded: Low=teal, Medium=yellow, High/Critical=orange), status badge, category, and formatted timestamp. Sort by timestamp descending by default. Provide a severity filter (dropdown: All/Low/Medium/High/Critical) and a status filter (dropdown: All/Open/Closed) that re-render the list client-side without re-querying the database. Show a "No incidents recorded" empty-state when the filtered list is empty. Each card must have a "View" button that shows the detail view.
  - **Accepts when:**
    - All incidents from demo data appear in the list on load.
    - The severity filter hides non-matching cards immediately.
    - The status filter hides non-matching cards immediately.
    - Severity badges use the correct accent colours.
    - Empty-state message appears when filters produce zero results.
  - **Files:** `src/pages/incidents.js`
  - **Depends on:** Task 2.3, Task 3.3, Task 4.1

- [x] Task 6.2: Implement incident detail view, create form, and edit form
  - **What to build:** Extend `incidents.js` with three sub-views: (a) Detail view: render all fields of a selected incident. Include "Edit", "Close" (if Open), and "Back" buttons. "Close" calls `modal.open` for confirmation, then `updateIncidentStatus(id, 'Closed')`. (b) Create form: a form with inputs for title, description, location, severity (select), category, and a submit button. On submit, call `storageService.saveIncident`; on `ValidationError`, call `renderFieldErrors` and move focus to the first invalid field; on success, navigate back to the list. (c) Edit form: same fields as create, pre-populated from the existing record; on submit, call `storageService.saveIncident` with the existing id (treat as an upsert via `db.put`). Add a "New Incident" button in the list view that opens the create form.
  - **Accepts when:**
    - Submitting the create form with an empty title shows a validation error beneath the title field and does not save.
    - Submitting a valid form saves the record and returns to the list, which now contains the new incident.
    - Closing an incident via the confirmation modal sets its status to Closed and updates the list card.
    - Editing an incident pre-populates all fields correctly.
  - **Files:** `src/pages/incidents.js`
  - **Depends on:** Task 2.3, Task 3.4, Task 3.3, Task 6.1

---

## Group 7 - Announcements Page

- [x] Task 7.1: Implement announcements list and create form
  - **What to build:** Implement `init(container)` for the announcements page. Render the list of all announcements sorted by timestamp descending. Each item shows: message text, a priority badge (colour-coded: Low=teal, Medium=yellow, High=orange, Urgent=orange with bold weight), and a human-readable timestamp (e.g., "3 Jan 2025, 14:32"). Show a "No announcements" empty-state when the list is empty. Provide a create form with a message textarea (required) and a priority select (Low/Medium/High/Urgent). On submit, call `storageService.saveAnnouncement`; on `ValidationError`, show the error beneath the textarea; on success, re-render the list with the new announcement at the top. Subscribe to `eventBus 'data:changed'` for the `announcements` store and re-render on change.
  - **Accepts when:**
    - Demo announcements appear on load with correct priority badges.
    - Submitting an empty message shows a validation error without saving.
    - A new announcement appears at the top of the list immediately after saving.
    - The timestamp is human-readable (not a raw Unix timestamp).
  - **Files:** `src/pages/announcements.js`
  - **Depends on:** Task 2.3, Task 3.3, Task 4.1

---

## Group 8 - Resources Page

- [x] Task 8.1: Implement resources list with filters
  - **What to build:** Implement the resources list in `resources.js`. Fetch all resources from `storageService`. Render each as a card showing type badge, description, quantity + unit, location, contact, and availability status. Provide a type filter (dropdown: All/Water/Food/Medicine/Transportation/Shelter) and a status filter (dropdown: All/Available/Unavailable). Both filters re-render the list client-side. Show a "No resources registered" empty-state. Each card has "Edit" and "Remove" buttons.
  - **Accepts when:**
    - All demo resources appear on load.
    - The type filter correctly limits the visible cards.
    - The status filter correctly limits the visible cards.
    - The empty-state message appears when no resources match the filter.
  - **Files:** `src/pages/resources.js`
  - **Depends on:** Task 2.3, Task 3.3, Task 4.1

- [x] Task 8.2: Implement resource create, edit, and remove actions
  - **What to build:** Extend `resources.js` with: (a) Create form: fields for type (select), description, quantity (number input), unit, location, contact. On submit, call `storageService.saveResource`; handle `ValidationError` with field-level errors and focus management. On success, re-render the list. (b) Edit form: same fields pre-populated; on submit, upsert via `db.put`. (c) Remove action: clicking "Remove" on a card opens a confirmation modal naming the resource. On confirm, call `storageService.deleteResource(id)` and re-render the list.
  - **Accepts when:**
    - Submitting the create form with quantity "0" shows a validation error on the quantity field.
    - Submitting a valid resource form saves it and shows it in the list.
    - The remove confirmation modal names the specific resource being deleted.
    - Confirming removal deletes the resource and removes its card from the list.
  - **Files:** `src/pages/resources.js`
  - **Depends on:** Task 2.3, Task 3.3, Task 3.4, Task 8.1

---

## Group 9 - Resource Matching Page

- [x] Task 9.1: Implement matcherService.js - scoring algorithm
  - **What to build:** Implement a module exporting `match(request, resources)` as a pure function (no DOM, no storage calls). Filter to resources where `type === request.resourceType` and `status === 'Available'`. Score each using the design algorithm: type match 40 pts (always awarded to any candidate after filtering); quantity sufficient 30 pts, quantity partial 15 pts; location word overlap 20 pts (excluding stop words: the, a, in, at, of), location substring 10 pts; priority bonus 10 pts for Urgent or High. Build an explanation string that lists each criterion with its awarded points and final score. Return `Match_Result[]` sorted by score descending. Return `[]` when no candidates exist.
  - **Accepts when:**
    - A resource with matching type, sufficient quantity, matching location word, and Urgent priority scores 100.
    - A resource with matching type, insufficient quantity, and no location overlap scores 55 (40 + 15).
    - Two resources with equal scores appear in a stable order.
    - The explanation string contains the awarded points for each criterion.
    - Calling `match` with an empty resources array returns `[]` without error.
  - **Files:** `src/services/matcherService.js`
  - **Depends on:** none

- [x] Task 9.2: Implement matching.js - request form and results view
  - **What to build:** Implement `init(container)` for the matching page. Render a request form with fields: resource type (select), quantity (number), location (text), priority (select). On submit, call `storageService.saveRequest`, then fetch all resources and call `matcherService.match`. Render the results as ranked cards. Each card shows: resource type, quantity and unit, location, contact, the numeric score (e.g., "Score: 85/100"), and the full explanation string. If no results, show "No available resources of the requested type were found." Each result card has a "Mark as Fulfilled" button that opens a confirmation modal; on confirm, calls `storageService.fulfillRequest(requestId, resourceId)`, then re-renders the results. Provide a filter for the request list (Open / Fulfilled). Subscribe to `eventBus 'data:changed'` for `resources` and `requests` stores.
  - **Accepts when:**
    - Submitting a request for a resource type that has no available match shows the no-match message.
    - Submitting a request for an available resource type renders at least one result card with a score and explanation.
    - Marking a result as fulfilled sets the resource status to Unavailable and the request to Fulfilled.
    - After fulfilment, the resource no longer appears in future match results for new requests.
    - The explanation string on each result card is human-readable and names the scoring criteria.
  - **Files:** `src/pages/matching.js`
  - **Depends on:** Task 2.3, Task 3.3, Task 3.4, Task 9.1

---

## Group 10 - QR Exchange Page

- [x] Task 10.1: Implement qrService.js - encode, decode, and image generation
  - **What to build:** Implement a module exporting: `encode(record, type)` - builds the canonical JSON payload object with `relay: '1'` and the appropriate fields (incident: title, location, severity, category, description; resource: resourceType, quantity, unit, location, contact) and returns `JSON.stringify` of that object. `decode(string)` - parses JSON, validates relay sentinel (`"relay": "1"`), validates `type` is `"incident"` or `"resource"`, validates all required fields are present and non-empty, validates quantity is a positive integer for resource payloads; throws `QRFormatError` with a specific message for each failure condition. `generateImage(jsonString)` - calls the global `QRCode` constructor to generate a QR code and resolves with a data URL. Define `QRFormatError` as a custom error class exported from this module.
  - **Accepts when:**
    - `encode` of a valid incident produces a JSON string containing `"relay":"1"` and `"type":"incident"`.
    - `decode` of a valid incident payload returns the structured object without throwing.
    - `decode` of a string with no `relay` field throws `QRFormatError` with a message mentioning the missing sentinel.
    - `decode` of a resource payload with `quantity: -1` throws `QRFormatError` mentioning the quantity.
    - `generateImage` with a valid JSON string resolves with a string starting with `data:image`.
  - **Files:** `src/services/qrService.js`
  - **Depends on:** Task 1.2

- [x] Task 10.2: Implement QR code generation UI
  - **What to build:** Add a "Generate QR" button to both the incident detail view (Task 6.2) and the resource list card view (Task 8.1). When clicked: call `qrService.encode(record, type)` to build the JSON string, call `qrService.generateImage(jsonString)` to get the data URL, then open a modal via `modal.open` with: an `<img>` element displaying the QR code, the JSON string displayed as plain text below the image (so the user can verify what is encoded), and a "Close" button.
  - **Accepts when:**
    - Clicking "Generate QR" on an incident opens a modal containing a visible QR code image.
    - The modal also displays the encoded JSON text.
    - Clicking "Close" dismisses the modal and returns focus to the button that opened it.
    - The same works for a resource record.
  - **Files:** `src/pages/incidents.js`, `src/pages/resources.js`, `src/services/qrService.js`
  - **Depends on:** Task 6.2, Task 8.2, Task 10.1, Task 3.4

- [x] Task 10.3: Implement qrExchange.js - manual import and camera scan
  - **What to build:** Implement `init(container)` for the QR Exchange page. Render two sections: (a) Manual import: a `<textarea>` for pasting a JSON string and an "Import" button. On click, call `qrService.decode(textarea.value)`; on `QRFormatError`, show the error message beneath the textarea; on success, show a preview form populated with the decoded fields (all fields read-only or editable, with a "Confirm Import" button and a "Cancel" button). (b) Camera scan: a "Scan QR Code" button that calls `getUserMedia({ video: { facingMode: 'environment' } })`; on success, render a `<video>` element and start a `requestAnimationFrame` scan loop that draws each frame to an offscreen `<canvas>` and calls `jsQR(imageData.data, width, height)`; when `jsQR` returns a result, stop the camera, call `qrService.decode(result.data)`; on success, show the same preview form; on `QRFormatError`, show an error toast and offer a "Try Again" button. On `getUserMedia` permission denied or error, hide the camera section and show the manual import section with a toast explaining that camera access is unavailable. When the user clicks "Confirm Import" on the preview form, call `storageService.saveIncident` or `storageService.saveResource` as appropriate, show a success toast, and navigate to the relevant section.
  - **Accepts when:**
    - Pasting a valid incident JSON string and clicking Import shows the preview form with correct field values.
    - Clicking Confirm Import saves the record and navigates to the incidents list.
    - Pasting a malformed string shows a descriptive error beneath the textarea without saving.
    - On a device with a camera, clicking "Scan QR Code" activates the camera and scans a physical or on-screen QR code.
    - When camera access is denied, the manual import textarea is shown and a toast explains why.
    - The app does not save any record without the user clicking Confirm on the preview form.
  - **Files:** `src/pages/qrExchange.js`
  - **Depends on:** Task 2.3, Task 3.3, Task 3.4, Task 10.1

---

## Group 11 - Unit Tests

- [x] Task 11.1: Create the browser test runner
  - **What to build:** Create `test/runner.html` as a minimal HTML page that imports test modules via `<script type="module">` and runs all exported test cases. Each test module exports an array of `{ name: string, run: () => void }` objects where `run()` throws on failure. The runner calls each `run()` in a try/catch, collects results, and renders a table showing test name and Pass/Fail status. Print a summary count to the page. No external test framework required.
  - **Accepts when:**
    - Opening `runner.html` in a browser shows a table of test results.
    - A deliberately failing test (`throw new Error('forced')`) shows as Fail with the error message.
    - A passing test shows as Pass.
  - **Files:** `test/runner.html`
  - **Depends on:** none

- [x] Task 11.2: Write unit tests for matcherService.js
  - **What to build:** Write all test cases from design.md section 10.1 for `matcherService`: (1) Returns empty array when resources array is empty. (2) Returns empty array when no resource matches the requested type. (3) Type match contributes 40 points. (4) Sufficient quantity contributes 30 points. (5) Partial quantity (below request) contributes 15 points. (6) Zero quantity contributes 0 quantity points. (7) Location word overlap contributes 20 points. (8) Location substring (no word overlap) contributes 10 points. (9) No location match contributes 0 location points. (10) Priority Urgent contributes 10 bonus points. (11) Priority High contributes 10 bonus points. (12) Priority Medium contributes 0 bonus points. (13) Results are sorted by score descending. (14) Explanation string contains the awarded points for each criterion that scored.
  - **Accepts when:**
    - All 14 test cases show as Pass in runner.html.
    - The test file imports only `matcherService.js` with no DOM or storage dependencies.
  - **Files:** `src/services/matcherService.test.js`
  - **Depends on:** Task 9.1, Task 11.1

- [x] Task 11.3: Write unit tests for qrService.js
  - **What to build:** Write all test cases from design.md section 10.1 for `qrService`: (1) `encode` of a valid incident produces JSON containing `relay: '1'` and `type: 'incident'`. (2) `encode` of a valid resource produces JSON containing `relay: '1'` and `type: 'resource'`. (3) `decode` of a valid incident payload returns the structured object. (4) `decode` of a valid resource payload returns the structured object. (5) `decode` of a string without the relay sentinel throws `QRFormatError`. (6) `decode` of a payload with unknown type throws `QRFormatError`. (7) `decode` of an incident payload missing a required field (e.g., `title`) throws `QRFormatError`. (8) `decode` of a resource payload with a non-integer quantity throws `QRFormatError`. (9) `decode` of a resource payload with a negative quantity throws `QRFormatError`. (10) `decode` of an invalid JSON string throws `QRFormatError`.
  - **Accepts when:**
    - All 10 test cases show as Pass in runner.html.
    - The test file does not require the QRCode global (only encode/decode, not generateImage, are exercised here).
  - **Files:** `src/services/qrService.test.js`
  - **Depends on:** Task 10.1, Task 11.1

- [x] Task 11.4: Write unit tests for storageService.js validation
  - **What to build:** Write all test cases from design.md section 10.1 for `storageService` validation. These tests exercise only the validation logic and do not need a real IndexedDB; replace `db.js` with an in-memory stub that accepts any put call. Test cases: (1) `saveIncident` throws `ValidationError` with `fields.title` when title is empty string. (2) `saveIncident` throws `ValidationError` with `fields.title` when title is whitespace only. (3) `saveIncident` throws `ValidationError` with `fields.severity` when severity is not a valid enum value. (4) `saveIncident` throws `ValidationError` with `fields.location` when location is empty. (5) `saveResource` throws `ValidationError` with `fields.quantity` when quantity is zero. (6) `saveResource` throws `ValidationError` with `fields.quantity` when quantity is negative. (7) `saveResource` throws `ValidationError` with `fields.quantity` when quantity is a non-integer (e.g., 2.5). (8) `saveRequest` throws `ValidationError` with `fields.resourceType` when resourceType is missing.
  - **Accepts when:**
    - All 8 test cases show as Pass in runner.html.
    - Tests do not open a real IndexedDB connection.
  - **Files:** `src/services/storageService.test.js`
  - **Depends on:** Task 2.3, Task 11.1

---

## Group 12 - Integration and Browser Tests

- [ ] Task 12.1: Verify end-to-end offline flow
  - **What to build:** Perform the manual browser test from design.md section 10.3 "Offline flow". Steps: (1) Load the app with network connectivity and confirm it loads correctly. (2) Disable the network in DevTools (Network tab, set to Offline). (3) Hard-reload the page - confirm it loads from the service worker cache (no network requests in DevTools, app is fully usable). (4) Create one incident, one announcement, one resource, and one request while offline - confirm all persist (reload and check). (5) Run resource matching while offline - confirm results appear. (6) Generate a QR code for an incident while offline - confirm the image appears. (7) Restore the network - confirm the connectivity bar updates to "Online" within 3 seconds. Document any failures as bugs in the incident tracker before proceeding.
  - **Accepts when:**
    - Steps 1-7 all pass in Chrome.
    - Steps 1-7 all pass in Firefox.
    - No unhandled errors appear in the console during any step.
  - **Files:** none (manual test; document results as a comment in this task)
  - **Depends on:** Task 2.6, Task 5.1, Task 6.2, Task 7.1, Task 8.2, Task 9.2, Task 10.3

- [ ] Task 12.2: Verify end-to-end QR exchange flow
  - **What to build:** Perform the manual browser test from design.md section 10.3 "QR exchange flow". Steps: (1) Navigate to an incident detail view and click "Generate QR" - confirm a QR code image and the encoded JSON text appear in the modal. (2) Copy the JSON text from the modal. (3) Navigate to the QR Exchange page and paste the JSON into the manual import textarea. (4) Click Import - confirm the preview form is populated with the correct incident fields. (5) Click Confirm Import - confirm the new incident appears in the incidents list. (6) Return to QR Exchange and paste a deliberately malformed string (e.g., `{"hello":"world"}`) - confirm a descriptive error appears and no record is saved. (7) If a camera is available, test the camera scan path: generate a QR code on screen, use the scan feature to scan it, and confirm the same preview and import flow works.
  - **Accepts when:**
    - Steps 1-6 all pass.
    - The error message in step 6 specifically names the missing `relay` sentinel (not a generic "Invalid format" message).
    - If a camera is available, step 7 also passes.
  - **Files:** none (manual test; document results as a comment in this task)
  - **Depends on:** Task 10.2, Task 10.3

- [ ] Task 12.3: Verify PWA installability and offline launch
  - **What to build:** Perform the service worker test from design.md section 10.4. Steps: (1) Serve the app over HTTPS or localhost. (2) In Chrome, trigger "Add to Home Screen" (or use Install in the address bar). Confirm the app installs without errors. (3) Stop the web server (or disable the network entirely). (4) Launch RELAY from the installed shortcut. Confirm it opens without a browser address bar and loads fully. (5) Open DevTools for the installed app (chrome://inspect) and confirm zero network requests were made - all assets came from cache.
  - **Accepts when:**
    - The app installs from Chrome without manifest errors.
    - The app launches from the installed shortcut with the network unavailable.
    - DevTools shows all assets served from Service Worker, not the network.
  - **Files:** none (manual test)
  - **Depends on:** Task 2.6, Task 1.3

- [ ] Task 12.4: Verify accessibility baseline
  - **What to build:** Perform the accessibility check from design.md section 10.3. Steps: (1) Navigate through all six sections using keyboard only (Tab to move, Enter/Space to activate, Escape to close modals). Confirm every interactive element is reachable and operable. (2) Open and close at least one modal (e.g., the incident close confirmation) using keyboard only - confirm focus is trapped inside and returns to the trigger on close. (3) Submit the incident create form with no fields filled in using keyboard only - confirm focus moves to the first invalid field and an error message is visible. (4) Run the axe-core browser extension on each of the six pages and resolve any issues flagged as critical or serious before marking this task complete.
  - **Accepts when:**
    - All six pages are fully keyboard-navigable.
    - Modal focus trap and focus return both work correctly.
    - Form validation moves focus to the first invalid field.
    - axe-core reports no critical or serious violations on any page.
  - **Files:** none (manual test; fix any accessibility bugs found in the relevant page or component files)
  - **Depends on:** Task 5.1, Task 6.2, Task 7.1, Task 8.2, Task 9.2, Task 10.3



