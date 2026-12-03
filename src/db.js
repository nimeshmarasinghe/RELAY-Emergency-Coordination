/**
 * db.js
 *
 * IndexedDB wrapper for RELAY. Provides a minimal Promise-based API over the
 * native IndexedDB request model. All five application stores are created and
 * indexed here. No record validation is performed — that is storageService's
 * responsibility.
 *
 * Database name : relay-db
 * Version       : 1
 *
 * Stores
 * ──────
 *   incidents     keyPath: id   indexes: status, severity
 *   announcements keyPath: id   indexes: (none)
 *   resources     keyPath: id   indexes: type, status
 *   requests      keyPath: id   indexes: status
 *   meta          keyPath: key  indexes: (none)
 *
 * Exported API
 * ────────────
 *   openDB()                              → Promise<IDBDatabase>
 *   get(store, id)                        → Promise<object|undefined>
 *   getAll(store)                         → Promise<object[]>
 *   put(store, record)                    → Promise<string>
 *   remove(store, id)                     → Promise<void>
 *   getAllWhere(store, indexName, value)   → Promise<object[]>
 *
 * Transaction completion guarantees
 * ──────────────────────────────────
 * Write operations (put, remove) resolve only after the enclosing
 * IDBTransaction fires oncomplete, confirming that the browser has durably
 * committed the change to disk. If the transaction aborts or errors at any
 * point — even after the individual IDBRequest has already succeeded — the
 * returned Promise rejects. Read operations additionally guard against a
 * transaction error that fires before or alongside the request result.
 */

const DB_NAME    = 'relay-db';
const DB_VERSION = 1;

/** Cached database connection. Populated on first openDB() call. */
let _db = null;

// ── Schema definition ─────────────────────────────────────────────────────────

/**
 * Called by IndexedDB when the database is first created or when
 * DB_VERSION is incremented. Creates all object stores and indexes.
 *
 * @param {IDBVersionChangeEvent} event
 */
function _onUpgradeNeeded(event) {
  const db = event.target.result;

  // incidents — open/closed emergency events
  if (!db.objectStoreNames.contains('incidents')) {
    const incidents = db.createObjectStore('incidents', { keyPath: 'id' });
    incidents.createIndex('status',   'status',   { unique: false });
    incidents.createIndex('severity', 'severity', { unique: false });
  }

  // announcements — broadcast messages
  if (!db.objectStoreNames.contains('announcements')) {
    db.createObjectStore('announcements', { keyPath: 'id' });
    // No indexes needed: list is always fetched in full and sorted in-memory
  }

  // resources — available items (water, food, medicine, transport, shelter)
  if (!db.objectStoreNames.contains('resources')) {
    const resources = db.createObjectStore('resources', { keyPath: 'id' });
    resources.createIndex('type',   'type',   { unique: false });
    resources.createIndex('status', 'status', { unique: false });
  }

  // requests — coordinator requests for resource types
  if (!db.objectStoreNames.contains('requests')) {
    const requests = db.createObjectStore('requests', { keyPath: 'id' });
    requests.createIndex('status', 'status', { unique: false });
  }

  // meta — application metadata (e.g. { key: 'seeded', value: true })
  if (!db.objectStoreNames.contains('meta')) {
    db.createObjectStore('meta', { keyPath: 'key' });
  }
}

// ── Database connection ───────────────────────────────────────────────────────

/**
 * Open (or reuse) the IndexedDB connection. The resolved database instance
 * is cached so subsequent calls return immediately without re-opening.
 *
 * @returns {Promise<IDBDatabase>}
 */
function openDB() {
  if (_db) return Promise.resolve(_db);

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = _onUpgradeNeeded;

    request.onsuccess = (event) => {
      _db = event.target.result;

      // If the connection is force-closed by the browser (e.g. another tab
      // opens a higher version), clear the cache so the next call re-opens.
      _db.onversionchange = () => {
        _db.close();
        _db = null;
      };

      resolve(_db);
    };

    request.onerror = (event) => {
      reject(new Error(
        `db: failed to open "${DB_NAME}" v${DB_VERSION}: ` +
        (event.target.error?.message ?? 'unknown error')
      ));
    };

    request.onblocked = () => {
      // Another tab has the database open at an older version.
      // We still wait — onsuccess will fire once it unblocks.
      console.warn('db: open request blocked — another tab may need to be closed.');
    };
  });
}

// ── Internal helpers ──────────────────────────────────────────────────────────

/**
 * Wrap a single IDBRequest in a Promise that resolves with the request
 * result on success, or rejects with the request error on failure.
 *
 * Used for both read and write requests. For writes, callers must also
 * wait on _txComplete() to confirm durable commit — see put() and remove().
 *
 * @param {IDBRequest} request
 * @returns {Promise<*>}
 */
function _requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = (event) => resolve(event.target.result);
    request.onerror   = (event) => reject(new Error(
      event.target.error?.message ?? 'IndexedDB request failed'
    ));
  });
}

/**
 * Return a Promise that resolves when the given IDBTransaction completes
 * successfully, or rejects if it errors or is aborted.
 *
 * This is attached once per transaction object. It is safe to call before
 * any requests are issued on that transaction.
 *
 * Why this is needed
 * ──────────────────
 * An IDBRequest's onsuccess fires when the browser has accepted the write
 * into its internal buffers, but the data is not yet guaranteed to be on
 * disk. The IDBTransaction oncomplete event is the browser's confirmation
 * that everything within that transaction has been durably committed. If the
 * transaction aborts after request.onsuccess has already fired (e.g. due to
 * a quota error, an unhandled error in another request on the same
 * transaction, or a browser-level abort), _requestResult would have already
 * resolved — leaving the caller believing the write succeeded when it did
 * not. _txComplete catches that case.
 *
 * @param {IDBTransaction} tx
 * @returns {Promise<void>}
 */
function _txComplete(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = ()      => resolve();
    tx.onerror    = (event) => reject(new Error(
      event.target.error?.message ?? 'Transaction failed'
    ));
    tx.onabort    = (event) => reject(new Error(
      event.target.error?.message ?? 'Transaction aborted'
    ));
  });
}

/**
 * Open a transaction on a single store and return the transaction and
 * object store handle. Callers own the returned transaction reference and
 * are responsible for deciding which completion strategy to apply.
 *
 * @param {string}                storeName
 * @param {'readonly'|'readwrite'} mode
 * @returns {Promise<{ tx: IDBTransaction, store: IDBObjectStore }>}
 */
async function _tx(storeName, mode) {
  const db    = await openDB();
  const tx    = db.transaction(storeName, mode);
  const store = tx.objectStore(storeName);
  return { tx, store };
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Retrieve a single record by its key.
 *
 * Resolves with the record object, or `undefined` if the key does not exist.
 * Rejects if the transaction errors or aborts before the result is delivered.
 *
 * @param {string} storeName - Object store name
 * @param {string} id        - Key value (matches the store's keyPath)
 * @returns {Promise<object|undefined>}
 */
async function get(storeName, id) {
  const { tx, store } = await _tx(storeName, 'readonly');

  // For reads: race the request result against transaction failure.
  // If the transaction aborts before onsuccess fires, _txComplete rejects
  // first and that rejection propagates. If the request succeeds before any
  // transaction-level error, the value is returned normally.
  //
  // We deliberately do NOT use Promise.all here: on a successful read the
  // transaction auto-commits after the last request, so oncomplete fires
  // shortly after onsuccess. Promise.race returns whichever settles first;
  // since onsuccess fires before oncomplete for reads, the data is returned
  // correctly and the txComplete promise is simply garbage-collected.
  return Promise.race([
    _requestResult(store.get(id)),
    _txComplete(tx).then(() => undefined), // oncomplete means success; value already delivered
  ]).catch((err) => {
    // Re-wrap to include store context for easier debugging
    throw new Error(`db.get("${storeName}", "${id}"): ${err.message}`);
  });
}

/**
 * Retrieve all records from a store.
 *
 * Resolves with an array (empty array when the store is empty).
 * Rejects if the transaction errors or aborts.
 *
 * @param {string} storeName
 * @returns {Promise<object[]>}
 */
async function getAll(storeName) {
  const { tx, store } = await _tx(storeName, 'readonly');

  return Promise.race([
    _requestResult(store.getAll()),
    _txComplete(tx).then(() => []),
  ]).catch((err) => {
    throw new Error(`db.getAll("${storeName}"): ${err.message}`);
  });
}

/**
 * Write (insert or overwrite) a record.
 *
 * Uses IDBObjectStore.put(), which replaces any existing record with the
 * same key. Resolves with the stored record's key only after the transaction
 * has completed (oncomplete), guaranteeing durable persistence.
 *
 * Rejects if either the individual request or the transaction fails.
 *
 * @param {string} storeName
 * @param {object} record    - Must include the field matching the keyPath
 * @returns {Promise<string>} Resolves with the record's key
 */
async function put(storeName, record) {
  const { tx, store } = await _tx(storeName, 'readwrite');

  // Capture the key from the request, but only resolve the outer Promise
  // once the transaction confirms durable commit via oncomplete.
  // If either the request or the transaction fails, the whole operation rejects.
  const [key] = await Promise.all([
    _requestResult(store.put(record)),
    _txComplete(tx),
  ]).catch((err) => {
    throw new Error(`db.put("${storeName}"): ${err.message}`);
  });

  return key;
}

/**
 * Delete a record by its key.
 *
 * Resolves with undefined after the transaction completes. If the key does
 * not exist the operation is a no-op (IndexedDB delete on a missing key
 * succeeds silently). Rejects if the transaction fails.
 *
 * @param {string} storeName
 * @param {string} id        - Key value to delete
 * @returns {Promise<void>}
 */
async function remove(storeName, id) {
  const { tx, store } = await _tx(storeName, 'readwrite');

  await Promise.all([
    _requestResult(store.delete(id)),
    _txComplete(tx),
  ]).catch((err) => {
    throw new Error(`db.remove("${storeName}", "${id}"): ${err.message}`);
  });
}

/**
 * Retrieve all records matching a specific index value.
 *
 * Uses IDBIndex.getAll(value) — returns every record whose indexed field
 * equals `value` exactly (no range, no cursor).
 *
 * Example: getAllWhere('resources', 'type', 'Water')
 *
 * @param {string} storeName  - Object store name
 * @param {string} indexName  - Index name (must exist on the store)
 * @param {*}      value      - Value to match against the index
 * @returns {Promise<object[]>}
 */
async function getAllWhere(storeName, indexName, value) {
  const { tx, store } = await _tx(storeName, 'readonly');
  const index = store.index(indexName);

  return Promise.race([
    _requestResult(index.getAll(value)),
    _txComplete(tx).then(() => []),
  ]).catch((err) => {
    throw new Error(`db.getAllWhere("${storeName}", "${indexName}"): ${err.message}`);
  });
}

/**
 * Atomically fulfill a resource request.
 *
 * Opens a single readwrite transaction spanning both the 'resources' and
 * 'requests' object stores. Within that one transaction it:
 *   1. Reads the resource record by resourceId.
 *   2. Reads the request record by requestId.
 *   3. Validates both records exist.
 *   4. Writes resource back with status 'Unavailable'.
 *   5. Writes request back with status 'Fulfilled' and matchedResourceId set.
 *
 * Because all reads and writes happen inside the same IDBTransaction, the
 * browser guarantees that either every change commits (oncomplete) or none
 * do (onerror / onabort). There is no partial-update window.
 *
 * All IDBRequests are issued synchronously within onsuccess callbacks,
 * which keeps the transaction active throughout. No await is used here —
 * yielding the event loop inside a transaction causes it to auto-commit
 * early and invalidates any pending requests.
 *
 * Resolves with an object containing the two updated records so the caller
 * can emit events with accurate data without a second read round-trip.
 *
 * Rejects with a descriptive Error if either record is not found, or if
 * the transaction fails for any reason (quota, abort, engine error).
 *
 * @param {string} requestId
 * @param {string} resourceId
 * @returns {Promise<{ resource: object, request: object }>}
 */
function atomicFulfill(requestId, resourceId) {
  return new Promise((resolve, reject) => {
    // We need openDB to have been called already so _db is available, but
    // openDB() itself is async. Use it as a Promise and kick off the
    // transaction once the connection is ready.
    openDB().then((database) => {
      // Single transaction across both stores.
      let tx;
      try {
        tx = database.transaction(['resources', 'requests'], 'readwrite');
      } catch (err) {
        return reject(new Error(`atomicFulfill: could not open transaction: ${err.message}`));
      }

      const resourceStore = tx.objectStore('resources');
      const requestStore  = tx.objectStore('requests');

      // Attach transaction-level handlers first so they are always set
      // regardless of which request fires an error.
      tx.onerror = (event) => reject(new Error(
        `atomicFulfill transaction error: ${event.target.error?.message ?? 'unknown'}`
      ));
      tx.onabort = (event) => reject(new Error(
        `atomicFulfill transaction aborted: ${tx.error?.message ?? 'unknown'}`
      ));

      // ── Step 1: read the resource ────────────────────────────────────────
      const resourceReq = resourceStore.get(resourceId);

      resourceReq.onerror = (event) => reject(new Error(
        `atomicFulfill: could not read resource "${resourceId}": ${event.target.error?.message}`
      ));

      resourceReq.onsuccess = (event) => {
        const resource = event.target.result;
        if (!resource) {
          tx.abort();
          return reject(new Error(`atomicFulfill: resource "${resourceId}" not found`));
        }

        // ── Step 2: read the request (still inside same transaction) ───────
        const requestReq = requestStore.get(requestId);

        requestReq.onerror = (event) => reject(new Error(
          `atomicFulfill: could not read request "${requestId}": ${event.target.error?.message}`
        ));

        requestReq.onsuccess = (event) => {
          const request = event.target.result;
          if (!request) {
            tx.abort();
            return reject(new Error(`atomicFulfill: request "${requestId}" not found`));
          }

          // ── Step 3: build updated records ──────────────────────────────
          const updatedResource = { ...resource, status: 'Unavailable' };
          const updatedRequest  = {
            ...request,
            status:            'Fulfilled',
            matchedResourceId: resourceId,
          };

          // ── Step 4 & 5: write both within the same transaction ──────────
          // Both put calls are issued synchronously here, keeping the
          // transaction alive. Individual put errors bubble to tx.onerror.
          resourceStore.put(updatedResource);
          requestStore.put(updatedRequest);

          // oncomplete fires only when every pending request in this
          // transaction has succeeded and the data is durably committed.
          tx.oncomplete = () => resolve({ resource: updatedResource, request: updatedRequest });
        };
      };
    }).catch(reject);
  });
}

export { openDB, get, getAll, put, remove, getAllWhere, atomicFulfill };
