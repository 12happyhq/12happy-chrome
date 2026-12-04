import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '../extension/lib/api.js';
import { GIVE_UP_MS, POLL_MS, REUSE_MS, runCheck, signupUrl } from '../extension/lib/check.js';
import { THREE_UP, apiWith, fakeArea, json, region } from './helpers.js';
import { createMemory } from '../extension/lib/settings.js';

/** A clock the test moves: sleep(ms) advances it, so 20 seconds take no time. */
function clock() {
  const state = { t: 1_000_000, slept: [] };
  return { state, now: () => state.t, sleep: async (ms) => { state.slept.push(ms); state.t += ms; } };
}

const START = { id: 'pre_1', claim_token: 'chk_1', status: 'running' };

function server({ running = 0, regions = THREE_UP, start = START } = {}) {
  let polls = 0;
  return apiWith((url, init) => {
    if (init.method === 'POST') return json(start, 202);
    polls += 1;
    return polls > running ? json({ status: 'done', regions }) : json({ status: 'running', regions: [] });
  });
}

test('polls once a second until the check is done', async () => {
  const { api, calls } = server({ running: 3 });
  const { now, sleep, state } = clock();
  const memory = createMemory(fakeArea());

  const done = await runCheck({ api, memory, host: 'acme.com', now, sleep });

  assert.equal(done.result.status, 'done');
  assert.equal(done.timedOut, false);
  assert.equal(done.ageSeconds, null);
  assert.deepEqual(state.slept, [POLL_MS, POLL_MS, POLL_MS]);
  assert.equal(calls.filter((c) => c.method === 'POST').length, 1);
  assert.equal(calls.filter((c) => c.method === 'GET').length, 4);
});

test('gives up at 20 seconds and does not remember an unfinished check', async () => {
  const { api, calls } = apiWith((url, init) => (init.method === 'POST' ? json(START, 202) : json({ status: 'running', regions: [] })));
  const { now, sleep, state } = clock();
  const area = fakeArea();

  const done = await runCheck({ api, memory: createMemory(area), host: 'acme.com', now, sleep });

  assert.equal(done.timedOut, true);
  assert.equal(done.result.status, 'running');
  assert.ok(state.t - 1_000_000 <= GIVE_UP_MS, 'polled past 20 seconds');
  assert.ok(state.t - 1_000_000 >= GIVE_UP_MS);
  assert.ok(calls.filter((c) => c.method === 'GET').length <= GIVE_UP_MS / POLL_MS + 1);
  assert.deepEqual(area.data, {});
});

test('a check that is partial is shown as it stands', async () => {
  const regions = [region('nyc', 'New York', true), region('ams', 'Amsterdam', true), region('tlv', 'Tel Aviv', null)];
  const { api } = apiWith((url, init) => (init.method === 'POST' ? json(START, 202) : json({ status: 'partial', regions })));
  const { now, sleep } = clock();

  const done = await runCheck({ api, memory: createMemory(fakeArea()), host: 'acme.com', now, sleep });

  assert.equal(done.result.status, 'partial');
  assert.equal(done.timedOut, false);
});

test('the same hostname again within 90 seconds is not asked again, and shows its age', async () => {
  const { api, calls } = server();
  const { now, sleep, state } = clock();
  const memory = createMemory(fakeArea());

  const first = await runCheck({ api, memory, host: 'acme.com', now, sleep });
  const requests = calls.length;

  state.t += 42_000;
  const again = await runCheck({ api, memory, host: 'acme.com', now, sleep });

  assert.equal(calls.length, requests, 'a request was sent for a reused result');
  assert.equal(again.ageSeconds, 42);
  assert.deepEqual(again.result, first.result);
  assert.deepEqual(again.start, { id: 'pre_1', claim_token: 'chk_1' });

  // Another hostname is its own memory.
  await runCheck({ api, memory, host: 'other.com', now, sleep });
  assert.ok(calls.length > requests);

  // And after 90 seconds the first is checked afresh.
  state.t += REUSE_MS;
  const before = calls.length;
  await runCheck({ api, memory, host: 'acme.com', now, sleep });
  assert.ok(calls.length > before);
});

test('when the API reused a recent check, its age is shown and the memory is as old', async () => {
  const { api } = server({ start: { ...START, reused: true, age_seconds: 30 } });
  const { now, sleep, state } = clock();
  const area = fakeArea();

  const done = await runCheck({ api, memory: createMemory(area), host: 'acme.com', now, sleep });

  assert.equal(done.ageSeconds, 30);
  assert.equal(area.data['check:acme.com'].at, state.t - 30_000);
});

test('a refused check is thrown for the caller, as one sentence', async () => {
  let { api } = apiWith(() => json({ detail: 'x' }, 429, { 'Retry-After': '300' }));
  const { now, sleep } = clock();
  await assert.rejects(runCheck({ api, memory: createMemory(fakeArea()), host: 'acme.com', now, sleep }), (e) => e instanceof ApiError && e.message === 'Try again in 5 minutes.');

  ({ api } = apiWith(() => json({ detail: "Private and internal addresses can't be checked." }, 422)));
  await assert.rejects(runCheck({ api, memory: createMemory(fakeArea()), host: 'acme.com', now, sleep }), (e) => e.message === "Private and internal addresses can't be checked.");
});

test('the memory is per hostname and holds no key and no more than the check', async () => {
  const { api } = server();
  const { now, sleep } = clock();
  const area = fakeArea();
  await runCheck({ api, memory: createMemory(area), host: 'acme.com', now, sleep });

  assert.deepEqual(Object.keys(area.data), ['check:acme.com']);
  assert.deepEqual(Object.keys(area.data['check:acme.com']).sort(), ['at', 'result', 'start']);
});

test('the sign-up link carries the check and says where it came from', () => {
  const url = new URL(signupUrl({ id: 'pre_1', claim_token: 'chk_1' }));
  assert.equal(url.origin + url.pathname, 'https://app.12hpy.com/signup');
  assert.equal(url.searchParams.get('claim'), 'chk_1');
  assert.equal(url.searchParams.get('preview'), 'pre_1');
  assert.equal(url.searchParams.get('utm_source'), 'chrome-extension');
  assert.equal(url.searchParams.get('utm_medium'), 'listing');
});
