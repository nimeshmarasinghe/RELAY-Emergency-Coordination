import {
  saveIncident,
  saveResource,
  saveRequest,
  ValidationError
} from './storageService.js';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function expectValidation(promise, field) {
  try {
    await promise;
  } catch (error) {
    assert(error instanceof ValidationError, 'Expected ValidationError.');
    assert(
      Object.prototype.hasOwnProperty.call(error.fields, field),
      `Expected validation error for "${field}", received: ${JSON.stringify(error.fields)}`
    );
    return;
  }
  throw new Error(`Expected validation failure for "${field}".`);
}

const validIncident = {
  title: 'Test incident',
  description: 'Test description',
  location: 'Main Hall',
  severity: 'Medium',
  category: 'Other'
};

const validResource = {
  type: 'Water',
  description: 'Drinking water',
  quantity: 10,
  unit: 'bottles',
  location: 'Main Hall',
  contact: '0771234567'
};

export default [
  {
    name: 'Incident rejects empty title',
    run: () => expectValidation(
      saveIncident({ ...validIncident, title: '' }),
      'title'
    )
  },
  {
    name: 'Incident rejects whitespace-only title',
    run: () => expectValidation(
      saveIncident({ ...validIncident, title: '   ' }),
      'title'
    )
  },
  {
    name: 'Incident rejects invalid severity',
    run: () => expectValidation(
      saveIncident({ ...validIncident, severity: 'Extreme' }),
      'severity'
    )
  },
  {
    name: 'Incident rejects empty location',
    run: () => expectValidation(
      saveIncident({ ...validIncident, location: '' }),
      'location'
    )
  },
  {
    name: 'Resource rejects zero quantity',
    run: () => expectValidation(
      saveResource({ ...validResource, quantity: 0 }),
      'quantity'
    )
  },
  {
    name: 'Resource rejects negative quantity',
    run: () => expectValidation(
      saveResource({ ...validResource, quantity: -2 }),
      'quantity'
    )
  },
  {
    name: 'Resource rejects non-integer quantity',
    run: () => expectValidation(
      saveResource({ ...validResource, quantity: 2.5 }),
      'quantity'
    )
  },
  {
    name: 'Request rejects missing resource type',
    run: () => expectValidation(
      saveRequest({
        quantity: 5,
        location: 'Main Hall',
        priority: 'High'
      }),
      'resourceType'
    )
  }
];
