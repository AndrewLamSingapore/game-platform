import assert from 'node:assert/strict';
import { enqueueViaRelay, sendPortfolioEvent } from './portfolioEventClient.js';
import { asPortfolioEvent, simulateScenario } from './portfolioSimulation.js';
import { validatePortfolioEvent } from './generated/portfolio-contracts.js';

const event = asPortfolioEvent(simulateScenario({ seed: 'client-test', iterations: 10 }));
assert.equal(validatePortfolioEvent(event).valid, true);
assert.equal(validatePortfolioEvent({ ...event, source: 'orqevia' }).valid, true);
assert.equal(validatePortfolioEvent({ ...event, source: 'prime' }).valid, false);
const missing = await sendPortfolioEvent(event, { url: '', token: '' });
assert.equal(missing.sent, false);

let request;
const sent = await sendPortfolioEvent(event, {
  url: 'https://example.invalid/api/cognitive/events', token: 'test',
  fetchImpl: async (url, options) => { request = { url, options }; return { ok: true, json: async () => ({ accepted: true }) }; },
});
assert.equal(sent.sent, true);
assert.equal(JSON.parse(request.options.body).schema_version, '1.0.0');

const legacyKeys = ['PRIME_EVENT_URL', 'PRIME_BASE_URL', 'PRIME_SPINE_TOKEN'];
const previousLegacy = Object.fromEntries(legacyKeys.map(key => [key, process.env[key]]));
try {
  process.env.PRIME_EVENT_URL = 'https://example.invalid/compat-events';
  process.env.PRIME_BASE_URL = '';
  process.env.PRIME_SPINE_TOKEN = 'compat-fixture';
  const compatible = await sendPortfolioEvent(event, {
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true, json: async () => ({ accepted: true }) };
    },
  });
  assert.equal(compatible.sent, true);
  assert.equal(request.url, 'https://example.invalid/compat-events');
  assert.equal(request.options.headers.authorization, 'Bearer compat-fixture');
} finally {
  for (const key of legacyKeys) {
    if (previousLegacy[key] === undefined) delete process.env[key];
    else process.env[key] = previousLegacy[key];
  }
}

const relayed = await enqueueViaRelay(event, {
  url: 'https://portal.example/api/portfolio-relay', token: 'relay-secret',
  fetchImpl: async (url, options) => {
    request = { url, options };
    return { ok: true, json: async () => ({ queued: true }) };
  },
});
assert.equal(relayed.queued, true);
assert.equal(request.options.headers.authorization, 'Bearer relay-secret');
assert.equal(JSON.parse(request.options.body).action, 'publish');
console.log('portfolio event client tests passed');
