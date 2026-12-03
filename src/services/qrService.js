/**
 * RELAY QR Service
 * Canonical QR payload encoding, decoding and image generation.
 */

export class QRFormatError extends Error {
  constructor(message) {
    super(message);
    this.name = 'QRFormatError';
  }
}

const INCIDENT_FIELDS = [
  'title',
  'location',
  'severity',
  'category',
  'description'
];

const RESOURCE_FIELDS = [
  'resourceType',
  'quantity',
  'unit',
  'location',
  'contact'
];

function requireText(value, field) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new QRFormatError(`Missing or invalid required field: ${field}.`);
  }
}

export function encode(record, type) {
  if (!record || typeof record !== 'object') {
    throw new QRFormatError('A valid record is required.');
  }

  if (type !== 'incident' && type !== 'resource') {
    throw new QRFormatError('Unknown QR record type.');
  }

  let payload;

  if (type === 'incident') {
    payload = {
      relay: '1',
      type: 'incident',
      title: record.title,
      location: record.location,
      severity: record.severity,
      category: record.category,
      description: record.description
    };

    INCIDENT_FIELDS.forEach(field => requireText(payload[field], field));
  } else {
    payload = {
      relay: '1',
      type: 'resource',
      resourceType: record.resourceType ?? record.type,
      quantity: record.quantity,
      unit: record.unit,
      location: record.location,
      contact: record.contact
    };

    ['resourceType', 'unit', 'location', 'contact'].forEach(field =>
      requireText(payload[field], field)
    );

    if (!Number.isInteger(payload.quantity) || payload.quantity <= 0) {
      throw new QRFormatError('Quantity must be a positive integer.');
    }
  }

  return JSON.stringify(payload);
}

export function decode(jsonString) {
  let payload;

  try {
    payload = JSON.parse(jsonString);
  } catch {
    throw new QRFormatError('Invalid JSON: the QR payload could not be parsed.');
  }

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    throw new QRFormatError('Invalid QR payload: expected a JSON object.');
  }

  if (!Object.prototype.hasOwnProperty.call(payload, 'relay')) {
    throw new QRFormatError('Missing RELAY sentinel: the relay field is required.');
  }

  if (payload.relay !== '1') {
    throw new QRFormatError('Invalid RELAY sentinel: expected relay "1".');
  }

  if (payload.type !== 'incident' && payload.type !== 'resource') {
    throw new QRFormatError('Unknown QR type: expected incident or resource.');
  }

  const fields = payload.type === 'incident'
    ? INCIDENT_FIELDS
    : RESOURCE_FIELDS;

  fields.forEach(field => requireText(
    field === 'quantity' ? String(payload[field] ?? '') : payload[field],
    field
  ));

  if (payload.type === 'resource') {
    if (!Number.isInteger(payload.quantity) || payload.quantity <= 0) {
      throw new QRFormatError('Quantity must be a positive integer.');
    }
  }

  return payload;
}

export function generateImage(jsonString) {
  return new Promise((resolve, reject) => {
    const QRCodeConstructor = globalThis.QRCode;

    if (typeof QRCodeConstructor !== 'function') {
      reject(new Error('QR code generator library is not loaded.'));
      return;
    }

    if (typeof jsonString !== 'string' || !jsonString.trim()) {
      reject(new QRFormatError('QR content must be a non-empty string.'));
      return;
    }

    const container = document.createElement('div');

    try {
      new QRCodeConstructor(container, {
        text: jsonString,
        width: 256,
        height: 256,
        correctLevel: QRCodeConstructor.CorrectLevel
          ? QRCodeConstructor.CorrectLevel.M
          : 1
      });
    } catch (error) {
      reject(new Error(`Could not generate QR code: ${error.message}`));
      return;
    }

    let attempts = 0;
    const maxAttempts = 100;

    function checkForImage() {
      attempts++;

      try {
        const canvas = container.querySelector('canvas');

        if (canvas && canvas.width > 0 && canvas.height > 0) {
          resolve(canvas.toDataURL('image/png'));
          return;
        }

        const image = container.querySelector('img');

        if (image && image.src.startsWith('data:image')) {
          resolve(image.src);
          return;
        }
      } catch (error) {
        reject(new Error(`Could not read generated QR image: ${error.message}`));
        return;
      }

      if (attempts >= maxAttempts) {
        reject(new Error('QR image generation timed out.'));
        return;
      }

      setTimeout(checkForImage, 25);
    }

    checkForImage();
  });
}
