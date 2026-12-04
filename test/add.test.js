import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addIfNew, alreadyLine } from '../extension/lib/add.js';
import { apiWith, json } from './helpers.js';

const ACCOUNT = { key: 'sk_live_secret_key_abcdef', orgId: 'o1' };

/** A tiny 12happy: the monitors of one organization, listed and created. */
function service(monitors = []) {
  return apiWith((url, init) => {
    if (init.method === 'POST') {
      const body = JSON.parse(init.body);
      monitors.push({ name: new URL(body.target).hostname, target: body.target, status: 'unknown' });
      return json({ data: monitors.at(-1) }, 201);
    }
    return json({ data: monitors });
  });
}

test('already monitored shows the name and status, and sends no POST', async () => {
  const { api, calls } = service([{ name: 'Acme', target: 'https://acme.com/', status: 'up' }]);

  const outcome = await addIfNew(api, ACCOUNT, 'acme.com');

  assert.deepEqual(outcome, { state: 'already', monitor: { name: 'Acme', status: 'up' } });
  assert.equal(calls.filter((c) => c.method === 'POST').length, 0);
  assert.equal(alreadyLine(outcome.monitor), 'Already monitored: Acme, up');
});

test('not found: one POST with the target only, the Bearer header and the client header', async () => {
  const { api, calls } = service();

  const outcome = await addIfNew(api, ACCOUNT, 'acme.com');

  assert.deepEqual(outcome, { state: 'added', monitor: { name: 'acme.com' } });
  const posts = calls.filter((c) => c.method === 'POST');
  assert.equal(posts.length, 1);
  assert.deepEqual(posts[0].body, { target: 'https://acme.com/' });
  assert.equal(posts[0].headers.Authorization, `Bearer ${ACCOUNT.key}`);
  assert.equal(posts[0].headers['X-12happy-Client'], 'chrome-extension/1.0.0');
});

test('a second add shows Already monitored: the guard is the extension, not the API', async () => {
  const { api, calls } = service();

  assert.equal((await addIfNew(api, ACCOUNT, 'acme.com')).state, 'added');
  const second = await addIfNew(api, ACCOUNT, 'acme.com');

  assert.equal(second.state, 'already');
  assert.equal(calls.filter((c) => c.method === 'POST').length, 1);
  assert.equal(alreadyLine(second.monitor), 'Already monitored: acme.com, waiting for its first check');
});

test('www and the bare name are different sites, so each can be added', async () => {
  const { api } = service([{ name: 'Marketing', target: 'https://www.acme.com/', status: 'up' }]);
  assert.equal((await addIfNew(api, ACCOUNT, 'acme.com')).state, 'added');
});

test('a plan limit or any refusal is the API sentence, thrown for the popup to show', async () => {
  const limit = 'Your Free plan allows 5 monitors. Upgrade to add more.';
  const { api } = apiWith((url, init) => (init.method === 'POST' ? json({ title: 'Plan limit', detail: limit }, 403) : json({ data: [] })));

  await assert.rejects(addIfNew(api, ACCOUNT, 'acme.com'), (e) => e.kind === 'refused' && e.message === limit);
});

test('status words', () => {
  for (const [status, word] of [['up', 'up'], ['down', 'down'], ['paused', 'paused'], ['degraded', 'slow'], ['unknown', 'waiting for its first check'], ['odd', 'odd']]) {
    assert.equal(alreadyLine({ name: 'A', status }), `Already monitored: A, ${word}`);
  }
});
