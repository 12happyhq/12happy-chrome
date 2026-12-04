import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createMemory, createSettings } from '../extension/lib/settings.js';
import { apiWith, fakeArea, json } from './helpers.js';

const KEY = 'sk_live_a_pasted_key_123456';
const orgs = (...names) => json({ data: names.map((name, i) => ({ id: `o${i + 1}`, name, kind: 'direct' })) });

test('one organization is chosen automatically and the key is saved in local storage only', async () => {
  const local = fakeArea();
  const sync = fakeArea();
  const session = fakeArea();
  const { api } = apiWith(() => orgs('Acme'));

  const account = await createSettings(local).connect(api, `  ${KEY}\n`);

  assert.deepEqual(account, { key: KEY, orgs: [{ id: 'o1', name: 'Acme' }], orgId: 'o1' });
  assert.deepEqual(local.data, { account });
  // Never the synced area (it travels to Google) and never the per-session memory.
  assert.deepEqual(sync.writes, []);
  assert.deepEqual(session.writes, []);
  assert.deepEqual(await createSettings(local).load(), account);
});

test('several organizations: the first is kept until one is chosen, and an unknown id changes nothing', async () => {
  const local = fakeArea();
  const settings = createSettings(local);
  const { api } = apiWith(() => orgs('Acme', 'Beta'));

  assert.equal((await settings.connect(api, KEY)).orgId, 'o1');
  assert.equal((await settings.choose('o2')).orgId, 'o2');
  assert.equal((await settings.load()).orgId, 'o2');
  assert.equal((await settings.choose('nope')).orgId, 'o2');
});

test('Remove key clears the key and the organization, both', async () => {
  const local = fakeArea();
  const settings = createSettings(local);
  const { api } = apiWith(() => orgs('Acme'));
  await settings.connect(api, KEY);

  await settings.remove();

  assert.deepEqual(local.data, {});
  assert.equal(await settings.load(), null);
});

test('a key the API refuses is not saved', async () => {
  const local = fakeArea();
  const { api } = apiWith(() => json({ detail: 'Unauthenticated.' }, 401));

  await assert.rejects(createSettings(local).connect(api, KEY), (e) => e.kind === 'auth');
  assert.deepEqual(local.writes, []);
});

test('a key that sees no organization is not saved', async () => {
  const local = fakeArea();
  const { api } = apiWith(() => json({ data: [] }));

  await assert.rejects(createSettings(local).connect(api, KEY), /cannot see any organization/);
  assert.deepEqual(local.writes, []);
});

test('something that is not a key is refused before any request', async () => {
  const local = fakeArea();
  const { api, calls } = apiWith(() => orgs('Acme'));
  const settings = createSettings(local);

  for (const bad of ['', '   ', 'two words', 'short', undefined, 'a'.repeat(600)]) {
    await assert.rejects(settings.connect(api, bad), /whole API key/);
  }
  assert.equal(calls.length, 0);
  assert.deepEqual(local.writes, []);
});

test('a key echoed back by the API never reaches an error', async () => {
  const { api } = apiWith(() => json({ detail: `No access for ${KEY}` }, 403));
  await assert.rejects(createSettings(fakeArea()).connect(api, KEY), (e) => {
    assert.ok(!e.message.includes(KEY), e.message);
    return true;
  });
});

test('the per-hostname memory is in the session area and keyed by hostname', async () => {
  const session = fakeArea();
  const memory = createMemory(session);
  assert.equal(await memory.get('acme.com'), null);
  await memory.set('acme.com', { at: 1 });
  assert.deepEqual(await memory.get('acme.com'), { at: 1 });
  assert.deepEqual(Object.keys(session.data), ['check:acme.com']);
});
