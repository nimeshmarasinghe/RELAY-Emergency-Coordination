/**
 * storageService.js
 *
 * Business-logic layer over db.js. Every write passes field validation before
 * anything touches IndexedDB. Successful writes and deletes emit a
 * 'data:changed' event through eventBus so subscribed UI components can
 * re-query and re-render without polling.
 *
 * This module does NOT own IndexedDB transactions — that is db.js's job.
 * This module does NOT own DOM rendering — that is the page controllers' job.
 *
 * Exported error classes
 * ──────────────────────
 *   ValidationError   thrown synchronously before any DB call when input is invalid
 *   StorageError      wraps a rejected db.js promise for callers that need to
 *                     distinguish a storage failure from a validation failure
 *
 * Exported save methods  (auto-generate id and timestamp)
 * ──────────────────────
 *   saveIncident(data)       → Promise<string>   resolved key
 *   saveAnnouncement(data)   → Promise<string>
 *   saveResource(data)       → Promise<string>
 *   saveRequest(data)        → Promise<string>
 *
 * Exported update methods
 * ───────────────────────
 *   updateIncidentStatus(id, status)         → Promise<void>
 *   updateResourceStatus(id, status)         → Promise<void>
 *   fulfillRequest(requestId, resourceId)    → Promise<void>
 *
 * Exported delete
 * ───────────────
 *   deleteResource(id)   → Promise<void>
 *
 * Exported pass-throughs (thin wrappers over db.js for page controllers)
 * ──────────────────────────────────────────────────────────────────────
 *   getAll(storeName)         → Promise<object[]>
 *   get(storeName, id)        → Promise<object|undefined>
 */

import * as db       from '../db.js';
import { emit }      from '../eventBus.js';

// ── Allowed enum values ───────────────────────────────────────────────────────

const SEVERITY  = Object.freeze(['Low', 'Medium', 'High', 'Critical']);
const PRIORITY  = Object.freeze(['Low', 'Medium', 'High', 'Urgent']);
const RES_TYPE  = Object.freeze(['Water', 'Food', 'Medicine', 'Transportation', 'Shelter']);
const INC_STATUS = Object.freeze(['Open', 'Closed']);
const RES_STATUS = Object.freeze(['Available', 'Unavailable']);
const REQ_STATUS = Object.freeze(['Open', 'Fulfilled']);

// ── Error classes ─────────────────────────────────────────────────────────────

/**
 * Thrown synchronously when one or more input fields fail validation.
 * The `fields` property maps each invalid field name to a human-readable
 * error message. Page controllers catch this and call renderFieldErrors().
 *
 * @example
 *   catch (err) {
 *     if (err instanceof ValidationError) renderFieldErrors(form, err.fields);
 *   }
 */
export class ValidationError extends Error {
  /**
   * @param {Object.<string, string>} fields  - { fieldName: errorMessage }
   */
  constructor(fields) {
    const summary = Object.values(fields).join('; ');
    super(`Validation failed: ${summary}`);
    this.name   = 'ValidationError';
    this.fields = fields;
  }
}

/**
 * Wraps a db.js rejection so callers can distinguish a storage-layer failure
 * (disk full, quota exceeded, IndexedDB unavailable) from a validation failure.
 */
export class StorageError extends Error {
  /** @param {string} message  @param {Error} [cause] */
  constructor(message, cause) {
    super(message);
    this.name  = 'StorageError';
    this.cause = cause ?? null;
  }
}

// ── Validation helpers ────────────────────────────────────────────────────────

/**
 * Build an error map for every field that fails its rule.
 * Returns null when all rules pass, throws ValidationError otherwise.
 *
 * @param {Array<[string, *, Function]>} rules  - [fieldName, value, check]
 *   check(value) should return a non-empty error string on failure, or falsy.
 */
function _validate(rules) {
  const errors = {};
  for (const [field, value, check] of rules) {
    const msg = check(value);
    if (msg) errors[field] = msg;
  }
  if (Object.keys(errors).length > 0) throw new ValidationError(errors);
}

/** Rule: value must be a non-empty string after trimming. */
const _requireText = (v) =>
  (typeof v === 'string' && v.trim().length > 0)
    ? null
    : 'This field is required.';

/** Rule factory: value must be one of the allowed enum members. */
const _requireEnum = (allowed) => (v) =>
  allowed.includes(v)
    ? null
    : `Must be one of: ${allowed.join(', ')}.`;

/** Rule: value must be a finite integer greater than zero. */
const _requirePositiveInt = (v) => {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 'Must be a number.';
  if (!Number.isInteger(v))                          return 'Must be a whole number (no decimals).';
  if (v <= 0)                                        return 'Must be greater than zero.';
  return null;
};

// ── Internal write helper ─────────────────────────────────────────────────────

/**
 * Write a record to the given store and emit 'data:changed'.
 * Wraps db.put rejection in StorageError so callers see a consistent type.
 *
 * @param {string} storeName
 * @param {object} record
 * @returns {Promise<string>}  the stored key
 */
async function _write(storeName, record) {
  try {
    const key = await db.put(storeName, record);
    emit('data:changed', { store: storeName, id: record.id ?? record.key });
    return key;
  } catch (err) {
    throw new StorageError(
      `Failed to save record to "${storeName}": ${err.message}`,
      err,
    );
  }
}

/**
 * Delete a record from the given store and emit 'data:changed'.
 *
 * @param {string} storeName
 * @param {string} id
 * @returns {Promise<void>}
 */
async function _erase(storeName, id) {
  try {
    await db.remove(storeName, id);
    emit('data:changed', { store: storeName, id });
  } catch (err) {
    throw new StorageError(
      `Failed to delete record "${id}" from "${storeName}": ${err.message}`,
      err,
    );
  }
}

// ── Save methods ──────────────────────────────────────────────────────────────

/**
 * Persist a new or updated incident.
 *
 * Required fields: title, description, location, severity, category.
 * Auto-set:        id (UUID), status ('Open' for new), timestamp (Date.now()).
 * On update (data.id already set) status and timestamp are preserved from data.
 *
 * @param {object} data
 * @returns {Promise<string>}  stored key
 */
export async function saveIncident(data) {
  _validate([
    ['title',       data.title,       _requireText],
    ['description', data.description, _requireText],
    ['location',    data.location,    _requireText],
    ['severity',    data.severity,    _requireEnum(SEVERITY)],
    ['category',    data.category,    _requireText],
  ]);

  const record = {
    id:          data.id        ?? crypto.randomUUID(),
    title:       data.title.trim(),
    description: data.description.trim(),
    location:    data.location.trim(),
    severity:    data.severity,
    category:    data.category.trim(),
    status:      data.status    ?? 'Open',
    timestamp:   data.timestamp ?? Date.now(),
  };

  return _write('incidents', record);
}

/**
 * Persist a new announcement.
 *
 * Required fields: message, priority.
 * Auto-set:        id, timestamp.
 *
 * @param {object} data
 * @returns {Promise<string>}
 */
export async function saveAnnouncement(data) {
  _validate([
    ['message',  data.message,  _requireText],
    ['priority', data.priority, _requireEnum(PRIORITY)],
  ]);

  const record = {
    id:        data.id        ?? crypto.randomUUID(),
    message:   data.message.trim(),
    priority:  data.priority,
    timestamp: data.timestamp ?? Date.now(),
  };

  return _write('announcements', record);
}

/**
 * Persist a new or updated resource.
 *
 * Required fields: type, description, quantity, unit, location, contact.
 * Auto-set:        id, status ('Available' for new), timestamp.
 *
 * @param {object} data
 * @returns {Promise<string>}
 */
export async function saveResource(data) {
  _validate([
    ['type',        data.type,        _requireEnum(RES_TYPE)],
    ['description', data.description, _requireText],
    ['quantity',    data.quantity,    _requirePositiveInt],
    ['unit',        data.unit,        _requireText],
    ['location',    data.location,    _requireText],
    ['contact',     data.contact,     _requireText],
  ]);

  const record = {
    id:          data.id        ?? crypto.randomUUID(),
    type:        data.type,
    description: data.description.trim(),
    quantity:    data.quantity,
    unit:        data.unit.trim(),
    location:    data.location.trim(),
    contact:     data.contact.trim(),
    status:      data.status    ?? 'Available',
    timestamp:   data.timestamp ?? Date.now(),
  };

  return _write('resources', record);
}

/**
 * Persist a new resource request.
 *
 * Required fields: resourceType, quantity, location, priority.
 * Auto-set:        id, status ('Open'), timestamp, matchedResourceId (null).
 *
 * @param {object} data
 * @returns {Promise<string>}
 */
export async function saveRequest(data) {
  _validate([
    ['resourceType', data.resourceType, _requireEnum(RES_TYPE)],
    ['quantity',     data.quantity,     _requirePositiveInt],
    ['location',     data.location,     _requireText],
    ['priority',     data.priority,     _requireEnum(PRIORITY)],
  ]);

  const record = {
    id:                data.id               ?? crypto.randomUUID(),
    resourceType:      data.resourceType,
    quantity:          data.quantity,
    location:          data.location.trim(),
    priority:          data.priority,
    status:            data.status           ?? 'Open',
    timestamp:         data.timestamp        ?? Date.now(),
    matchedResourceId: data.matchedResourceId ?? null,
  };

  return _write('requests', record);
}

// ── Update methods ────────────────────────────────────────────────────────────

/**
 * Change an incident's status (Open → Closed or vice-versa).
 *
 * @param {string} id
 * @param {'Open'|'Closed'} status
 * @returns {Promise<void>}
 */
export async function updateIncidentStatus(id, status) {
  if (!INC_STATUS.includes(status)) {
    throw new ValidationError({ status: `Must be one of: ${INC_STATUS.join(', ')}.` });
  }

  let existing;
  try {
    existing = await db.get('incidents', id);
  } catch (err) {
    throw new StorageError(`Could not read incident "${id}": ${err.message}`, err);
  }

  if (!existing) {
    throw new StorageError(`Incident "${id}" not found.`);
  }

  await _write('incidents', { ...existing, status });
}

/**
 * Change a resource's availability status.
 *
 * @param {string} id
 * @param {'Available'|'Unavailable'} status
 * @returns {Promise<void>}
 */
export async function updateResourceStatus(id, status) {
  if (!RES_STATUS.includes(status)) {
    throw new ValidationError({ status: `Must be one of: ${RES_STATUS.join(', ')}.` });
  }

  let existing;
  try {
    existing = await db.get('resources', id);
  } catch (err) {
    throw new StorageError(`Could not read resource "${id}": ${err.message}`, err);
  }

  if (!existing) {
    throw new StorageError(`Resource "${id}" not found.`);
  }

  await _write('resources', { ...existing, status });
}

/**
 * Atomically mark a request as Fulfilled and its matched resource as
 * Unavailable.
 *
 * Delegates to db.atomicFulfill(), which opens a single readwrite
 * IDBTransaction spanning both the 'resources' and 'requests' stores.
 * All reads and writes execute within that one transaction, so the browser
 * guarantees that either both changes commit (oncomplete) or neither does
 * (onerror / onabort). There is no partial-update window and no rollback
 * logic is needed here.
 *
 * 'data:changed' events are emitted only after oncomplete confirms durable
 * commit — never speculatively before the transaction has settled.
 *
 * @param {string} requestId
 * @param {string} resourceId
 * @returns {Promise<void>}
 */
export async function fulfillRequest(requestId, resourceId) {
  let updated;
  try {
    updated = await db.atomicFulfill(requestId, resourceId);
  } catch (err) {
    throw new StorageError(
      `fulfillRequest failed: ${err.message}`,
      err,
    );
  }

  // Both writes are durable. Emit one event per changed store.
  emit('data:changed', { store: 'resources', id: updated.resource.id });
  emit('data:changed', { store: 'requests',  id: updated.request.id  });
}

// ── Delete ────────────────────────────────────────────────────────────────────

/**
 * Permanently delete a resource record.
 *
 * @param {string} id
 * @returns {Promise<void>}
 */
/**
 * Permanently delete an incident record.
 *
 * @param {string} id
 * @returns {Promise<void>}
 */
export async function deleteIncident(id) {
  return _erase('incidents', id);
}
export async function deleteResource(id) {
  return _erase('resources', id);
}

// ── Pass-throughs ─────────────────────────────────────────────────────────────

/**
 * Return all records from any store. Page controllers use this directly for
 * list views that need every record (e.g. incidents, announcements).
 *
 * @param {string} storeName
 * @returns {Promise<object[]>}
 */
export async function getAll(storeName) {
  try {
    return await db.getAll(storeName);
  } catch (err) {
    throw new StorageError(`Failed to read all from "${storeName}": ${err.message}`, err);
  }
}

/**
 * Return a single record by key from any store.
 *
 * @param {string} storeName
 * @param {string} id
 * @returns {Promise<object|undefined>}
 */
export async function get(storeName, id) {
  try {
    return await db.get(storeName, id);
  } catch (err) {
    throw new StorageError(`Failed to read "${id}" from "${storeName}": ${err.message}`, err);
  }
}
