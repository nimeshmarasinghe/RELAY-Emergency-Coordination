import {
  encode,
  decode,
  QRFormatError
} from './qrService.js';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function expectQRFailure(callback, messagePart) {
  try {
    callback();
  } catch (error) {
    assert(error instanceof QRFormatError, 'Expected QRFormatError.');
    assert(
      error.message.toLowerCase().includes(messagePart.toLowerCase()),
      `Unexpected error message: ${error.message}`
    );
    return;
  }
  throw new Error('Expected QRFormatError, but no error was thrown.');
}

const incident = {
  title: 'Flood near Main Road',
  location: 'Main Road',
  severity: 'High',
  category: 'Flood',
  description: 'Flood water affecting homes'
};

const resource = {
  type: 'Water',
  quantity: 100,
  unit: 'bottles',
  location: 'Main Hall',
  contact: '0771234567'
};

export default [
  {
    name: 'Incident encoding includes RELAY sentinel and type',
    run: () => {
      const data = JSON.parse(encode(incident, 'incident'));
      assert(data.relay === '1' && data.type === 'incident', 'Incorrect incident payload.');
    }
  },
  {
    name: 'Resource encoding includes RELAY sentinel and type',
    run: () => {
      const data = JSON.parse(encode(resource, 'resource'));
      assert(data.relay === '1' && data.type === 'resource', 'Incorrect resource payload.');
    }
  },
  {
    name: 'Valid incident decoding returns structured object',
    run: () => {
      const data = decode(encode(incident, 'incident'));
      assert(data.title === incident.title, 'Incident title mismatch.');
      assert(data.location === incident.location, 'Incident location mismatch.');
    }
  },
  {
    name: 'Valid resource decoding returns structured object',
    run: () => {
      const data = decode(encode(resource, 'resource'));
      assert(data.resourceType === 'Water', 'Resource type mismatch.');
      assert(data.quantity === 100, 'Resource quantity mismatch.');
    }
  },
  {
    name: 'Missing RELAY sentinel throws QRFormatError',
    run: () => expectQRFailure(
      () => decode(JSON.stringify({ type: 'incident' })),
      'sentinel'
    )
  },
  {
    name: 'Unknown QR type throws QRFormatError',
    run: () => expectQRFailure(
      () => decode(JSON.stringify({ relay: '1', type: 'unknown' })),
      'unknown QR type'
    )
  },
  {
    name: 'Missing incident title throws QRFormatError',
    run: () => expectQRFailure(
      () => decode(JSON.stringify({
        relay: '1',
        type: 'incident',
        location: 'Main Road',
        severity: 'High',
        category: 'Flood',
        description: 'Flooding'
      })),
      'title'
    )
  },
  {
    name: 'Non-integer resource quantity throws QRFormatError',
    run: () => expectQRFailure(
      () => decode(JSON.stringify({
        relay: '1',
        type: 'resource',
        resourceType: 'Water',
        quantity: 2.5,
        unit: 'bottles',
        location: 'Main Hall',
        contact: '0771234567'
      })),
      'quantity'
    )
  },
  {
    name: 'Negative resource quantity throws QRFormatError',
    run: () => expectQRFailure(
      () => decode(JSON.stringify({
        relay: '1',
        type: 'resource',
        resourceType: 'Water',
        quantity: -1,
        unit: 'bottles',
        location: 'Main Hall',
        contact: '0771234567'
      })),
      'quantity'
    )
  },
  {
    name: 'Invalid JSON throws QRFormatError',
    run: () => expectQRFailure(
      () => decode('{not valid json'),
      'invalid json'
    )
  }
];
