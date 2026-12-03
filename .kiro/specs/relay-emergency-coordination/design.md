# Design Document â€” RELAY Emergency Coordination

## Table of Contents

1. [Architecture](#1-architecture)
2. [Project File Structure](#2-project-file-structure)
3. [Data Models](#3-data-models)
4. [Component Responsibilities](#4-component-responsibilities)
5. [Offline Storage and Caching Strategy](#5-offline-storage-and-caching-strategy)
6. [QR Exchange Workflow](#6-qr-exchange-workflow)
7. [Resource Matching Algorithm](#7-resource-matching-algorithm)
8. [Error Handling and Validation](#8-error-handling-and-validation)
9. [Accessibility and Safety Considerations](#9-accessibility-and-safety-considerations)
10. [Testing Strategy](#10-testing-strategy)

---

## 1. Architecture

RELAY is a single-page Progressive Web App with no server-side component. All logic runs in the browser. Data persists in IndexedDB. A service worker handles offline asset caching.

### Layers

```
â”Œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”
â”‚                   UI Layer                       â”‚
â”‚  HTML templates + CSS design system + DOM events â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚               Application Layer                  â”‚
â”‚  Page controllers Â· Router Â· State Â· Validation  â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚                Service Layer                     â”‚
â”‚  StorageService Â· MatcherService Â· QRService     â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚              Persistence Layer                   â”‚
â”‚  IndexedDB (via db.js wrapper)                   â”‚
â”œâ”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”¤
â”‚           Platform / Browser APIs                â”‚
â”‚  Service Worker Â· Camera API Â· Web App Manifest  â”‚
â””â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”˜
```

### Key architectural decisions

- **No framework.** Vanilla JavaScript modules (`type="module"`) keep the bundle small and dependency-free.
- **Hash-based routing.** `window.location.hash` drives navigation between sections without server routing. This works correctly when served from a file origin or any static host.
- **Event bus.** A lightweight publish/subscribe module (`eventBus.js`) decouples storage writes from UI refreshes. When a record is saved the storage layer emits an event; the dashboard and list views subscribe and update their counts without polling.
- **Service worker sits outside `src/`.** It must be registered from the root scope (`/sw.js`) so it controls all app pages.
- **QR library loaded locally.** `qrcode.min.js` (generator) and `jsQR.min.js` (scanner) are vendored into `public/vendor/` so they are available offline. No CDN dependency.

### Data flow â€” write path

```
User submits form
  â†’ Controller validates input
    â†’ StorageService.save(record)
      â†’ db.js writes to IndexedDB
        â†’ eventBus.emit('data:changed', { store, id })
          â†’ Subscribed views re-query and re-render
```

### Data flow â€” read path

```
User navigates to section
  â†’ Router calls page controller init()
    â†’ Controller calls StorageService.getAll(store, filters)
      â†’ db.js queries IndexedDB
        â†’ Controller renders results into the DOM
```

---

## 2. Project File Structure

```
RELAY/
â”œâ”€â”€ public/
â”‚   â”œâ”€â”€ index.html              # App shell â€” single HTML file
â”‚   â”œâ”€â”€ manifest.json           # PWA manifest
â”‚   â”œâ”€â”€ icons/
â”‚   â”‚   â”œâ”€â”€ icon-192.png
â”‚   â”‚   â””â”€â”€ icon-512.png
â”‚   â””â”€â”€ vendor/
â”‚       â”œâ”€â”€ qrcode.min.js       # QR code generator (vendored)
â”‚       â””â”€â”€ jsQR.min.js         # QR code scanner (vendored)
â”œâ”€â”€ src/
â”‚   â”œâ”€â”€ main.js                 # Entry point â€” registers SW, starts router
â”‚   â”œâ”€â”€ router.js               # Hash-based client-side router
â”‚   â”œâ”€â”€ eventBus.js             # Publish/subscribe event bus
â”‚   â”œâ”€â”€ db.js                   # IndexedDB wrapper (open, get, put, delete, getAll)
â”‚   â”œâ”€â”€ demoData.js             # Demo_Data seed records
â”‚   â”‚
â”‚   â”œâ”€â”€ services/
â”‚   â”‚   â”œâ”€â”€ storageService.js   # CRUD + validation layer over db.js
â”‚   â”‚   â”œâ”€â”€ matcherService.js   # Resource matching algorithm
â”‚   â”‚   â””â”€â”€ qrService.js        # QR encode / decode / format validation
â”‚   â”‚
â”‚   â”œâ”€â”€ components/
â”‚   â”‚   â”œâ”€â”€ nav.js              # Persistent navigation bar
â”‚   â”‚   â”œâ”€â”€ modal.js            # Reusable confirmation / preview modal
â”‚   â”‚   â”œâ”€â”€ toast.js            # Non-blocking status notifications
â”‚   â”‚   â”œâ”€â”€ chart.js            # Canvas-based bar charts (dashboard)
â”‚   â”‚   â””â”€â”€ statusBar.js        # Online/offline connectivity indicator
â”‚   â”‚
â”‚   â””â”€â”€ pages/
â”‚       â”œâ”€â”€ dashboard.js        # Dashboard summary and charts
â”‚       â”œâ”€â”€ incidents.js        # Incident list, detail, create/edit/close
â”‚       â”œâ”€â”€ announcements.js    # Announcement list and create form
â”‚       â”œâ”€â”€ resources.js        # Resource list, create/edit/remove
â”‚       â”œâ”€â”€ matching.js         # Request form and match results
â”‚       â””â”€â”€ qrExchange.js       # QR generate, scan, manual import
â”‚
â””â”€â”€ sw.js                       # Service worker (cache-first strategy)
```

### File naming conventions

- One module per file, file name matches the default export.
- `camelCase` for all JavaScript file names.
- CSS lives in a single `<style>` block inside `index.html` during initial build; it may be extracted to `public/styles.css` once the design system is stable.

---

## 3. Data Models

All records stored in IndexedDB use plain JavaScript objects. Each store uses `id` as the keyPath. IDs are generated with `crypto.randomUUID()`.

### 3.1 Incident

```js
{
  id:          String,   // UUID, auto-generated
  title:       String,   // required, non-empty
  description: String,   // required, non-empty
  location:    String,   // required, non-empty
  severity:    String,   // enum: 'Low' | 'Medium' | 'High' | 'Critical'
  category:    String,   // required, non-empty free text
  status:      String,   // enum: 'Open' | 'Closed'
  timestamp:   Number    // Date.now() at creation time
}
```

### 3.2 Announcement

```js
{
  id:        String,   // UUID, auto-generated
  message:   String,   // required, non-empty
  priority:  String,   // enum: 'Low' | 'Medium' | 'High' | 'Urgent'
  timestamp: Number    // Date.now() at creation time
}
```

### 3.3 Resource

```js
{
  id:          String,   // UUID, auto-generated
  type:        String,   // enum: 'Water' | 'Food' | 'Medicine' | 'Transportation' | 'Shelter'
  description: String,   // required, non-empty
  quantity:    Number,   // required, positive integer
  unit:        String,   // required, non-empty (e.g. 'litres', 'boxes', 'beds')
  location:    String,   // required, non-empty
  contact:     String,   // required, non-empty
  status:      String,   // enum: 'Available' | 'Unavailable'
  timestamp:   Number    // Date.now() at creation time
}
```

### 3.4 Request

```js
{
  id:             String,   // UUID, auto-generated
  resourceType:   String,   // enum: same values as Resource.type
  quantity:       Number,   // required, positive integer
  location:       String,   // required, non-empty
  priority:       String,   // enum: 'Low' | 'Medium' | 'High' | 'Urgent'
  status:         String,   // enum: 'Open' | 'Fulfilled'
  timestamp:      Number,   // Date.now() at creation time
  matchedResourceId: String | null  // set when fulfilled
}
```

### 3.5 Match_Result (transient â€” not persisted)

```js
{
  resource:    Resource,  // the candidate resource object
  score:       Number,    // 0â€“100 composite score
  explanation: String     // plain-language breakdown
}
```

### 3.6 QR Payload

The string encoded into a QR code is a JSON object with a `relay` version prefix. This is the canonical interchange format; no other format is accepted on import.

**Incident payload:**
```json
{
  "relay": "1",
  "type": "incident",
  "title": "...",
  "location": "...",
  "severity": "...",
  "category": "...",
  "description": "..."
}
```

**Resource payload:**
```json
{
  "relay": "1",
  "type": "resource",
  "resourceType": "...",
  "quantity": 0,
  "unit": "...",
  "location": "...",
  "contact": "..."
}
```

The `relay` field is used as a format sentinel during validation. Any string lacking it, or containing an unrecognised `type`, is rejected.

### 3.7 IndexedDB stores summary

| Store name      | Key path | Description                      |
|-----------------|----------|----------------------------------|
| `incidents`     | `id`     | All incident records             |
| `announcements` | `id`     | All announcement records         |
| `resources`     | `id`     | All resource records             |
| `requests`      | `id`     | All resource request records     |
| `meta`          | `key`    | App metadata (e.g. seeded flag)  |

The `meta` store holds a single record `{ key: 'seeded', value: true }` written on first launch after Demo_Data is loaded. Its presence prevents re-seeding on subsequent loads.

---

## 4. Component Responsibilities

### 4.1 `main.js`

- Registers the service worker (`sw.js`) if supported.
- Displays an informational message if IndexedDB or service workers are absent (Req 9.7, 9.8).
- Calls `db.js` to open (or upgrade) the IndexedDB database.
- Seeds Demo_Data via `demoData.js` if the `meta.seeded` flag is not set.
- Displays the Demo_Data notice banner (Req 9.4).
- Mounts the persistent navigation (`nav.js`) and connectivity status bar (`statusBar.js`).
- Starts the router.

### 4.2 `router.js`

- Listens to `hashchange` and the initial `load` event.
- Maps hash fragments to page controllers (`#dashboard`, `#incidents`, `#announcements`, `#resources`, `#matching`, `#qr`).
- Calls `controller.init(container)` on navigation, passing the main content container element.
- Clears the content container before mounting the new page.

### 4.3 `db.js`

- Opens the IndexedDB database (`relay-db`, version 1) with all five stores.
- Exposes a minimal async API: `get(store, id)`, `getAll(store)`, `put(store, record)`, `delete(store, id)`, `getAllWhere(store, indexName, value)`.
- Returns rejected promises on failure; callers handle errors.
- Does not validate record shapes â€” that responsibility belongs to `storageService.js`.

### 4.4 `storageService.js`

- Wraps `db.js` with business-level validation before every write.
- Validates required fields, enum membership, and numeric constraints.
- Emits `eventBus` events (`data:changed`) after successful writes and deletes.
- Provides typed methods: `saveIncident`, `saveAnnouncement`, `saveResource`, `saveRequest`, `updateResourceStatus`, `fulfillRequest`.

### 4.5 `matcherService.js`

- Accepts a `Request` object and an array of `Resource` objects.
- Filters to resources where `type === request.resourceType` and `status === 'Available'`.
- Scores each candidate and returns a sorted array of `Match_Result` objects.
- Contains no DOM references and no storage calls; it is a pure function.
- See Â§7 for the scoring algorithm.

### 4.6 `qrService.js`

- `encode(record, type)` â€” produces the canonical JSON string for a given incident or resource.
- `decode(string)` â€” parses a JSON string, validates the `relay` sentinel and `type` field, and returns a typed payload or throws a descriptive error.
- `generateImage(string)` â€” calls the vendored `QRCode` library and returns a data URL.
- `scanFromVideo(videoElement)` â€” uses the vendored `jsQR` library to read frames from a `<video>` element and returns the decoded string when a code is found.
- Does not read from or write to storage.

### 4.7 `eventBus.js`

- Implements `on(event, handler)`, `off(event, handler)`, and `emit(event, data)`.
- Used by storage service to notify views of data changes.
- Keeps modules loosely coupled; pages subscribe on mount and unsubscribe on unmount.

### 4.8 `nav.js`

- Renders the top navigation bar with links to all six sections.
- Highlights the active link by comparing `window.location.hash`.
- Updates the active state on `hashchange`.

### 4.9 `statusBar.js`

- Listens to `window.online` and `window.offline` events.
- Updates a persistent banner element with current connectivity state within 3 seconds (Req 7.6, 7.7).
- The banner is always rendered; it changes text and color, it does not appear or disappear.

### 4.10 `modal.js`

- Renders a focusable `<dialog>` element for confirmations and QR previews.
- Accepts a title, body content (HTML string or DOM node), and an array of action buttons.
- Traps focus within the dialog while open.
- Closes on Escape key or explicit cancel action.

### 4.11 `toast.js`

- Shows a brief non-blocking notification at the bottom of the screen.
- Accepts a message string and a type (`success`, `error`, `info`).
- Auto-dismisses after 4 seconds; the user can also dismiss manually.
- Announced to screen readers via `aria-live="polite"`.

### 4.12 `chart.js`

- Draws bar charts onto a `<canvas>` element using the Canvas 2D API.
- Accepts a `{ labels: string[], values: number[], colors: string[] }` configuration object.
- Used by the dashboard to show incidents by severity and resources by type.
- Does not depend on any external charting library.

### 4.13 Page controllers

Each page module exports an `init(container)` function that:

1. Renders the page's static HTML scaffold into `container`.
2. Queries any data it needs via `storageService`.
3. Binds DOM event listeners for forms, buttons, and filters.
4. Subscribes to relevant `eventBus` events to handle live updates.
5. Returns a cleanup function (or stores listeners for the router to call on unmount).

| Page controller    | Key responsibilities                                                            |
|--------------------|---------------------------------------------------------------------------------|
| `dashboard.js`     | Summary counts, two charts, empty-state message, Demo_Data notice               |
| `incidents.js`     | List with sort/filter, detail view, create/edit form, close action              |
| `announcements.js` | List with priority badges, create form                                           |
| `resources.js`     | List with type/status filter, create/edit form, remove confirmation             |
| `matching.js`      | Request form, match result list with explanations, fulfil action                |
| `qrExchange.js`    | Generate modal, camera scanner, manual import form                              |

---

## 5. Offline Storage and Caching Strategy

### 5.1 Service worker cache (`sw.js`)

The service worker uses a **cache-first** strategy for all application shell assets.

**Precached on install:**
- `index.html`
- `src/main.js` and all JavaScript modules under `src/`
- `public/manifest.json`
- `public/icons/icon-192.png`, `public/icons/icon-512.png`
- `public/vendor/qrcode.min.js`
- `public/vendor/jsQR.min.js`

**Cache versioning:** The cache is named `relay-v1`. On activation, the service worker deletes any caches with a different name prefix. This provides a clean update path: increment the version string to force a cache refresh on next load.

**Fetch strategy:**

```
Request arrives
  â†’ Is it in the cache?
    YES â†’ Serve from cache (no network request)
    NO  â†’ Fetch from network
            â†’ On success: cache the response, return it
            â†’ On failure: return a fallback offline page
              (a minimal "You are offline" HTML fragment)
```

The service worker does not intercept IndexedDB operations; those run entirely within the page context.

### 5.2 IndexedDB persistence

- All five stores persist across sessions.
- `db.js` opens the database with `indexedDB.open('relay-db', 1)`.
- The `onupgradeneeded` handler creates all stores and any needed indexes on first open. Indexes planned:
  - `incidents`: index on `status` (for filtering open/closed), index on `severity`.
  - `resources`: index on `type`, index on `status`.
  - `requests`: index on `status`.
- No data is ever written to `localStorage` or `sessionStorage`.

### 5.3 Demo_Data seeding

On first launch (detected by absence of `meta.seeded`), `demoData.js` writes records directly via `storageService` without triggering the interactive Demo_Data notice. After all records are written, `main.js` sets `meta.seeded` and displays the notice banner. The banner can be dismissed but reappears on each session until the user explicitly closes it via a persistent dismissal flag stored in `meta`.

---

## 6. QR Exchange Workflow

### 6.1 Generation

```
User opens Incident or Resource detail view
  â†’ Clicks "Generate QR"
    â†’ qrService.encode(record, type) produces canonical JSON string
      â†’ qrService.generateImage(jsonString) produces data URL via QRCode library
        â†’ modal.js renders <img src=dataUrl> with a caption and "Close" button
          â†’ User screenshots or shares the QR image
```

The modal displays the data encoded in the QR code as plain text below the image so the user can verify what is being shared (Req 6.3).

### 6.2 Scanning (camera)

```
User navigates to QR Exchange â†’ "Scan QR"
  â†’ App requests camera permission via getUserMedia({ video: { facingMode: 'environment' } })
    â†’ On permission granted:
        â†’ <video> element starts streaming
        â†’ Scan loop runs at ~10 fps using requestAnimationFrame
          â†’ Each frame: draw to offscreen <canvas>, call jsQR(imageData)
            â†’ On successful decode: stop camera, call qrService.decode(string)
              â†’ On valid RELAY format: show preview form populated with decoded fields
                â†’ User reviews and confirms
                  â†’ storageService saves the new record
                    â†’ App navigates to the relevant list (incidents or resources)
              â†’ On invalid format: show descriptive error toast, restart scan loop option
    â†’ On permission denied or unavailable: display manual import fallback
```

### 6.3 Manual import fallback

```
User pastes or types a JSON string into the manual import <textarea>
  â†’ Clicks "Import"
    â†’ qrService.decode(string) validates format
      â†’ On valid: show same preview form as camera scan path
      â†’ On invalid: show field-level error message beneath the textarea
```

Both paths converge at the preview form. The user sees exactly what will be saved before confirming. The app never saves a QR-imported record without explicit confirmation (Req 6.6, 6.7).

### 6.4 Format validation rules (`qrService.decode`)

A string is accepted if and only if:
1. It is valid JSON.
2. It contains `"relay": "1"`.
3. It contains `"type"` equal to `"incident"` or `"resource"`.
4. All required fields for the given type are present and non-empty (title/location/severity/category/description for incidents; resourceType/quantity/unit/location/contact for resources).
5. For resource payloads, `quantity` is a positive integer.

Any failure at steps 1â€“5 produces a specific error message identifying which condition failed (Req 6.9).

---

## 7. Resource Matching Algorithm

`matcherService.match(request, resources)` is a pure deterministic function. It returns `Match_Result[]` sorted by score descending.

### 7.1 Scoring

Each candidate resource starts at 0 and accumulates points across four criteria. Maximum total score is 100.

| Criterion           | Points | Condition                                                                 |
|---------------------|--------|---------------------------------------------------------------------------|
| Type match          | 40     | `resource.type === request.resourceType` (always true for candidates)     |
| Quantity sufficient | 30     | `resource.quantity >= request.quantity`                                   |
| Quantity partial    | 15     | `resource.quantity > 0 && resource.quantity < request.quantity`           |
| Location proximity  | 20     | Location strings share at least one common word (case-insensitive)        |
| Location partial    | 10     | Either string is a substring of the other (case-insensitive)              |
| Priority bonus      | 10     | `request.priority === 'Urgent'` or `request.priority === 'High'`          |

**Type match** contributes 40 points and is applied first. Only resources matching the requested type are scored; non-matching resources are excluded entirely before scoring begins, so the type match points are always awarded to any scored candidate.

**Quantity** contributes up to 30 points. Full points for sufficient quantity, partial credit for any positive quantity below the request amount, zero for quantity of zero (edge case guard).

**Location proximity** contributes up to 20 points using simple string matching. This is an intentional design choice: without GPS or geocoding (which would require a network API), exact coordinates are unavailable. String matching on location text is transparent and reproducible. Full 20 points if any word in the resource location appears in the request location (excluding common stop words: "the", "a", "in", "at", "of"). Partial 10 points if one string is a substring of the other.

**Priority bonus** contributes up to 10 points for high-urgency requests. This nudges matches for urgent requests to rank higher when other criteria are equal, biasing scarce resources toward the most critical needs.

### 7.2 Explanation string

The explanation is assembled from the criteria that contributed points:

```
"Type: Water (match, +40). Quantity: 50 available vs 30 requested (sufficient, +30).
Location: 'North Hall' shares 'Hall' with request location 'Main Hall' (+20).
Priority: Urgent (+10). Score: 100/100."
```

This gives coordinators a transparent audit trail for every match result (Req 5.5).

### 7.3 No-match case

If no resources of the requested type exist with `status === 'Available'`, `matcherService.match` returns an empty array. The matching page displays: *"No available resources of the requested type were found."* (Req 5.6).

### 7.4 Fulfil action

When a coordinator marks a Match_Result as fulfilled:
1. `storageService.updateResourceStatus(resourceId, 'Unavailable')` is called.
2. `storageService.fulfillRequest(requestId, resourceId)` is called.
3. Both calls must succeed; if either fails the state is not partially updated â€” the error is shown and no changes are persisted.
4. The request and resource lists emit `data:changed` events and re-render.

---

## 8. Error Handling and Validation

### 8.1 Input validation

All form submissions are validated client-side by `storageService` before any IndexedDB write. Validation runs synchronously in the service layer, not in the DOM event handler, so the same rules apply regardless of how data enters the system (form, QR import, or demo seed).

**Validation rules applied to every write:**

| Field type    | Rule                                                       |
|---------------|------------------------------------------------------------|
| Required text | Must be a non-empty string after trimming whitespace       |
| Enum field    | Must be one of the explicitly defined allowed values       |
| Quantity      | Must be a finite number, integer, greater than zero        |
| ID            | Auto-generated by `crypto.randomUUID()`; never user-input |

On failure, `storageService` throws a `ValidationError` (a custom Error subclass) with a `fields` property mapping field names to error messages. Page controllers catch this and pass the `fields` map to a `renderFieldErrors(form, fields)` utility that injects error text beneath each invalid field and moves focus to the first invalid field (Req 8.6).

### 8.2 Storage errors

`db.js` wraps every IndexedDB transaction in a try/catch and rejects the returned Promise on failure. `storageService` propagates the rejection as a `StorageError`. Page controllers catch `StorageError` and display a `toast` notification with a plain-language message. The failed record is never shown as saved (Req 9.2).

### 8.3 Browser capability checks

`main.js` performs two capability checks before mounting the app:

1. **IndexedDB absent:** display a full-screen informational message; do not attempt to open the database (Req 9.7).
2. **Service workers absent:** display a dismissible banner; continue loading the app in online-only mode (Req 9.8).

These checks run synchronously before any async operations begin.

### 8.4 QR decode errors

`qrService.decode` throws a `QRFormatError` with a human-readable message for each validation failure (not valid JSON, missing sentinel, unknown type, missing required field, invalid quantity). The calling page catches this and displays the error beneath the import input. The error is specific enough for the user to understand what is wrong with the payload.

### 8.5 Camera access errors

If `getUserMedia` throws or is denied:
- The camera view is hidden.
- The manual import fallback is shown automatically.
- A toast notification explains that camera access was not granted.

No unhandled promise rejections are exposed to the user.

### 8.6 Global unhandled rejection guard

`main.js` attaches a `window.addEventListener('unhandledrejection', ...)` handler that logs the error to the console and shows a generic error toast. This prevents silent failures from going unnoticed during use.

---

## 9. Accessibility and Safety Considerations

### 9.1 Color and contrast

The design system uses three primary colors:
- **Background:** `#0d1b2a` (dark navy)
- **Primary accent:** `#1db9a0` (teal)
- **Alert accent:** `#ff6b2b` (emergency orange) â€” used only for High/Critical severity and Urgent priority indicators

All foreground text colors are chosen to meet WCAG 2.1 AA contrast ratio of 4.5:1 against their background. The alert orange is not used as a text color on the dark navy background without a contrast-safe pairing; instead, it appears as a badge background with dark text, or as an icon color paired with a text label.

### 9.2 Keyboard navigation

- All interactive elements (buttons, links, form inputs, selects) are reachable via Tab in a logical DOM order.
- Modal dialogs trap focus using a `focusTrap` utility that cycles Tab within the open dialog.
- When a modal closes, focus returns to the element that opened it.
- Filter controls and list items are keyboard-operable.

### 9.3 Screen reader support

- All form inputs have associated `<label>` elements.
- Icon-only buttons have `aria-label` attributes.
- Status badge icons have `role="img"` and `aria-label`.
- The connectivity status bar uses `aria-live="polite"` so changes are announced without interrupting the user.
- Toast notifications use `aria-live="polite"`.
- Modal dialogs use `role="dialog"` with `aria-labelledby` and `aria-modal="true"`.
- Empty-state messages are rendered as visible `<p>` elements, not hidden or CSS-only.

### 9.4 Responsive layout

- The layout uses CSS Grid and Flexbox with no fixed pixel widths on containers.
- Minimum supported viewport width is 320 px; no horizontal scrolling occurs at this width.
- Navigation collapses to an icon-row or a hamburger menu on small screens.
- Form inputs and buttons have a minimum touch target size of 44 Ã— 44 px (WCAG 2.5.5 AAA, applied as a practical mobile-first choice).

### 9.5 Destructive action confirmation

Every destructive action â€” removing a resource, closing an incident, fulfilling a request â€” goes through `modal.js` with explicit "Confirm" and "Cancel" buttons before execution (Req 8.8). The confirmation dialog names the specific record and action to prevent accidental confirmation.

### 9.6 Safety constraints (application-level)

RELAY must never mislead users about its capabilities. The following constraints are enforced at the UI level:

- No button, link, or message uses language implying dispatch, delivery, or communication with emergency services.
- The word "synchronized" or any variant does not appear in the UI.
- All match results display the explanation string from `matcherService` which describes only local data comparisons.
- The Demo_Data notice banner is displayed on first launch and uses the exact phrase: *"This application is loaded with sample data for demonstration purposes. RELAY does not replace emergency services."*

### 9.7 XSS prevention

All user-entered text is inserted into the DOM using `textContent` or `createTextNode`, never `innerHTML`. When HTML structure is needed for a rendered record (e.g., a card with multiple fields), the structure is built programmatically via `createElement` and `textContent` assignments. The `renderFieldErrors` utility follows the same pattern. No `eval`, `Function()`, or dynamic `<script>` injection is used anywhere in the codebase.

---

## 10. Testing Strategy

RELAY has no build pipeline, so all tests run directly in the browser or via a lightweight test runner that can execute ES modules natively (e.g., the browser's own `<script type="module">` or a Node.js runner with `--experimental-vm-modules`). No Jest, no Webpack, no transpilation is required.

### 10.1 Unit tests

**Target modules:** `matcherService.js`, `qrService.js`, `storageService.js` (validation logic only), `db.js` (using a fake IndexedDB via `fake-indexeddb` or an in-memory stub).

| Module           | Tests                                                                                      |
|------------------|--------------------------------------------------------------------------------------------|
| `matcherService` | Returns empty array when no candidates. Scores type match correctly. Awards full quantity points when sufficient. Awards partial points when quantity is below request. Awards location points on word match. Awards location points on substring match. Awards priority bonus for Urgent and High only. Sorts results descending by score. Explanation string contains correct point values. |
| `qrService`      | `encode` produces valid JSON with relay sentinel. `decode` accepts valid incident payload. `decode` accepts valid resource payload. `decode` rejects missing sentinel. `decode` rejects unknown type. `decode` rejects missing required field. `decode` rejects non-integer quantity. `decode` rejects negative quantity. |
| `storageService` | `saveIncident` throws `ValidationError` on empty title. Throws on invalid severity enum. Throws on empty location. `saveResource` throws on non-integer quantity. Throws on zero quantity. `saveRequest` throws on missing resourceType. |

### 10.2 Integration tests

These run against a real (or fake) IndexedDB instance in a browser-like environment.

- Save an incident and retrieve it by ID.
- Save a resource and update its status to Unavailable.
- Submit a request, run matching, fulfil the top result, verify resource status and request status are both updated.
- Seed Demo_Data, verify counts match expected minimums (5 incidents, 3 announcements, 8 resources).
- Verify `meta.seeded` is set after first seed.
- Verify seeding does not repeat on second `main.js` init when `meta.seeded` is already set.

### 10.3 Manual browser tests

Performed in Chrome and Firefox before each milestone.

**Offline flow:**
1. Load the app with network connectivity.
2. Disable network in DevTools.
3. Reload â€” verify the app loads from service worker cache.
4. Create an incident, announcement, resource, and request â€” verify all persist.
5. Run matching â€” verify results appear.
6. Generate a QR code â€” verify image appears.
7. Restore network â€” verify the connectivity indicator updates within 3 seconds.

**QR exchange flow:**
1. Generate a QR code for an incident.
2. Use the manual import field to paste the JSON string.
3. Verify the preview form is populated correctly.
4. Confirm import â€” verify the new incident appears in the incident list.
5. Paste a malformed string â€” verify a descriptive error appears without saving.

**Accessibility check:**
1. Navigate all six sections using keyboard only (Tab, Enter, Escape).
2. Open and close every modal using keyboard.
3. Submit a form with errors using keyboard â€” verify focus moves to the first invalid field.
4. Run axe-core browser extension on each page; resolve any critical or serious violations before milestone sign-off.

### 10.4 Service worker test

1. Install the app via "Add to Home Screen" in Chrome.
2. Kill the web server.
3. Launch from the home screen â€” verify the app loads.
4. Verify no network requests appear in DevTools (all served from cache).

### 10.5 Test file location

Test files live alongside the modules they test, suffixed with `.test.js`:

```
src/services/matcherService.test.js
src/services/qrService.test.js
src/services/storageService.test.js
```

A single `test/runner.html` file imports all test modules and reports pass/fail counts in the browser console and in a minimal on-screen table. No test framework is required; each test file exports an array of `{ name, run }` objects where `run()` throws on failure.
