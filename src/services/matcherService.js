/**
 * RELAY Resource Matching Service
 *
 * Pure deterministic matching logic.
 * No DOM access, storage calls, or network requests.
 *
 * match(request, resources) returns Match_Result[]:
 * { resource, score, explanation }
 */

const STOP_WORDS = new Set(['the', 'a', 'in', 'at', 'of']);

function normalize(value) {
  return String(value ?? '').trim().toLowerCase();
}

function getLocationScore(requestLocation, resourceLocation) {
  const requestText = normalize(requestLocation);
  const resourceText = normalize(resourceLocation);

  if (!requestText || !resourceText) {
    return { points: 0, reason: 'no location match' };
  }

  const requestWords = requestText
    .split(/\s+/)
    .filter(word => word && !STOP_WORDS.has(word));

  const resourceWords = resourceText
    .split(/\s+/)
    .filter(word => word && !STOP_WORDS.has(word));

  const sharedWord = resourceWords.some(word =>
    requestWords.includes(word)
  );

  if (sharedWord) {
    return { points: 20, reason: 'shared location word' };
  }

  if (
    requestText.includes(resourceText) ||
    resourceText.includes(requestText)
  ) {
    return { points: 10, reason: 'partial location match' };
  }

  return { points: 0, reason: 'no location match' };
}

/**
 * Find and score available resources for a request.
 *
 * @param {object} request
 * @param {object[]} resources
 * @returns {{resource: object, score: number, explanation: string}[]}
 */
export function match(request, resources) {
  if (!request || typeof request !== 'object') {
    throw new TypeError('A valid request object is required.');
  }

  if (!Array.isArray(resources)) {
    throw new TypeError('Resources must be an array.');
  }

  const candidates = resources.filter(resource =>
    resource &&
    resource.type === request.resourceType &&
    resource.status === 'Available'
  );

  const results = candidates.map(resource => {
    let score = 40;

    const reasons = [
      `Type: ${resource.type} (match, +40).`
    ];

    const available = Number(resource.quantity);
    const requested = Number(request.quantity);

    if (
      Number.isFinite(available) &&
      Number.isFinite(requested) &&
      available >= requested
    ) {
      score += 30;
      reasons.push(
        `Quantity: ${available} available vs ${requested} requested (sufficient, +30).`
      );
    } else if (Number.isFinite(available) && available > 0) {
      score += 15;
      reasons.push(
        `Quantity: ${available} available vs ${requested} requested (partial, +15).`
      );
    } else {
      reasons.push('Quantity: no usable quantity available (+0).');
    }

    const location = getLocationScore(
      request.location,
      resource.location
    );

    score += location.points;

    reasons.push(
      `Location: ${resource.location} (${location.reason}, +${location.points}).`
    );

    if (request.priority === 'Urgent' || request.priority === 'High') {
      score += 10;
      reasons.push(`Priority: ${request.priority} (+10).`);
    } else {
      reasons.push(`Priority: ${request.priority} (no bonus, +0).`);
    }

    reasons.push(`Score: ${score}/100.`);

    return {
      resource,
      score,
      explanation: reasons.join(' ')
    };
  });

  return results.sort((a, b) => b.score - a.score);
}