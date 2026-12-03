import { match } from './matcherService.js';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function runMatch(request, resource) {
  return match(request, [{
    id: 'test-resource',
    type: 'Food',
    quantity: 10,
    location: 'Remote Island',
    status: 'Available',
    ...resource
  }]);
}

const baseRequest = {
  resourceType: 'Food',
  quantity: 10,
  location: 'Main Hall',
  priority: 'Medium'
};

export default [
  {
    name: 'Empty resources return empty array',
    run: () => assert(
      match(baseRequest, []).length === 0,
      'Expected an empty result.'
    )
  },
  {
    name: 'No matching resource type returns empty array',
    run: () => assert(
      match(baseRequest, [{
        type: 'Water',
        quantity: 10,
        location: 'Main Hall',
        status: 'Available'
      }]).length === 0,
      'A different resource type should not match.'
    )
  },
  {
    name: 'Type match contributes 40 points',
    run: () => assert(
      runMatch(baseRequest, { quantity: 0 })[0]?.score === 40,
      'Expected 40 points for type only.'
    )
  },
  {
    name: 'Sufficient quantity contributes 30 points',
    run: () => assert(
      runMatch(baseRequest, { quantity: 10 })[0]?.score === 70,
      'Expected 70 points for type and sufficient quantity.'
    )
  },
  {
    name: 'Partial quantity contributes 15 points',
    run: () => assert(
      runMatch(baseRequest, { quantity: 5 })[0]?.score === 55,
      'Expected 55 points for type and partial quantity.'
    )
  },
  {
    name: 'Zero quantity contributes zero quantity points',
    run: () => assert(
      runMatch(baseRequest, { quantity: 0 })[0]?.score === 40,
      'Expected only the 40 type points.'
    )
  },
  {
    name: 'Location word overlap contributes 20 points',
    run: () => assert(
      runMatch({ ...baseRequest, location: 'Main Hall' }, {
        quantity: 0,
        location: 'Main District'
      })[0]?.score === 60,
      'Expected 40 type + 20 location points.'
    )
  },
  {
    name: 'Location substring contributes 10 points',
    run: () => assert(
      runMatch({ ...baseRequest, location: 'northmainhall' }, {
        quantity: 0,
        location: 'mainhall'
      })[0]?.score === 50,
      'Expected 40 type + 10 substring points.'
    )
  },
  {
    name: 'No location match contributes zero location points',
    run: () => assert(
      runMatch(baseRequest, { quantity: 0, location: 'Remote Island' })[0]?.score === 40,
      'Expected only the 40 type points.'
    )
  },
  {
    name: 'Urgent priority contributes 10 bonus points',
    run: () => assert(
      runMatch({ ...baseRequest, priority: 'Urgent' }, { quantity: 0 })[0]?.score === 50,
      'Expected 50 points.'
    )
  },
  {
    name: 'High priority contributes 10 bonus points',
    run: () => assert(
      runMatch({ ...baseRequest, priority: 'High' }, { quantity: 0 })[0]?.score === 50,
      'Expected 50 points.'
    )
  },
  {
    name: 'Medium priority contributes zero bonus points',
    run: () => assert(
      runMatch({ ...baseRequest, priority: 'Medium' }, { quantity: 0 })[0]?.score === 40,
      'Expected 40 points.'
    )
  },
  {
    name: 'Results are sorted by score descending',
    run: () => {
      const results = match(baseRequest, [
        { id: 'low', type: 'Food', quantity: 0, location: 'Remote Island', status: 'Available' },
        { id: 'high', type: 'Food', quantity: 20, location: 'Main Hall', status: 'Available' }
      ]);
      assert(results[0].score >= results[1].score, 'Results are not sorted.');
      assert(results[0].resource.id === 'high', 'Highest-scoring resource should be first.');
    }
  },
  {
    name: 'Explanation contains awarded points for each criterion',
    run: () => {
      const result = runMatch(
        { ...baseRequest, priority: 'Urgent' },
        { quantity: 20, location: 'Main Hall' }
      )[0];
      for (const value of ['+40', '+30', '+20', '+10', '100/100']) {
        assert(result.explanation.includes(value), `Explanation is missing ${value}.`);
      }
    }
  }
];



