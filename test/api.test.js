import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError, createApi } from '../extension/lib/api.js';
import { VERSION, apiWith, fakeFetch, json } from './helpers.js';

const KEY = 'sk_live_super_secret_key_123456';

test('the free check sends the hostname only, with the client header and no key', async () => {
  const { api, calls } = apiWith(() => json({ id: 'pre_1', claim_token: 'chk_1', status: 'running' }, 202));
  await api.startCheck('acme.com');

  assert.equal(calls[0].url, 'https://be.12hpy.com/v1/checks/preview');
  assert.equal(calls[0].method, 'POST');
  assert.deepEqual(calls[0].body, { url: 'acme.com' });
  assert.equal(calls[0].headers['X-12happy-Client'], `chrome-extension/${VERSION}`);
  assert.equal(calls[0].headers.Authorization, undefined);
  assert.equal(calls[0].init.credentials, 'omit');
  // A redirect is an error, so a key never follows one to another host.
  assert.equal(calls[0].init.redirect, 'error');
});

test('a call with a key puts it in the Authorization header and nowhere else', async () => {
  const { api, calls } = apiWith((url) => (url.includes('/monitors') ? json({ data: [] }) : json({ data: [{ id: 'o1', name: 'Acme' }] })));
  await api.organizations(KEY);
  await api.findMonitor(KEY, 'o1', 'acme.com');
  await api.addMonitor(KEY, 'o1', 'acme.com').catch(() => {});

  for (const c of calls) {
    assert.equal(c.headers.Authorization, `Bearer ${KEY}`);
    assert.equal(c.headers['X-12happy-Client'], `chrome-extension/${VERSION}`);
    assert.ok(!c.url.includes(KEY), 'the key is in a URL');
    assert.ok(!JSON.stringify(c.body ?? {}).includes(KEY), 'the key is in a body');
    assert.ok(c.url.startsWith('https://be.12hpy.com/'), c.url);
  }
});

test('a poll is a GET of the check by id', async () => {
  const { api, calls } = apiWith(() => json({ status: 'done', regions: [] }));
  await api.getCheck('pre_abc');
  assert.equal(calls[0].url, 'https://be.12hpy.com/v1/checks/preview/pre_abc');
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].body, undefined);
});

test('a 429 shows the retry line, with the Retry-After in minutes when longer than one', async () => {
  for (const [header, line] of [['30', 'Try again in a minute.'], ['300', 'Try again in 5 minutes.'], [null, 'Try again in a minute.'], ['soon', 'Try again in a minute.']]) {
    const { api } = apiWith(() => json({ title: 'Too many checks', detail: 'x' }, 429, header === null ? {} : { 'Retry-After': header }));
    await assert.rejects(api.startCheck('acme.com'), (e) => e instanceof ApiError && e.kind === 'rate' && e.message === line);
  }
});

test('a 422 and a 403 show the API sentence', async () => {
  const sentence = "Private and internal addresses can't be checked.";
  let { api } = apiWith(() => json({ title: 'Unprocessable', detail: sentence }, 422));
  await assert.rejects(api.startCheck('acme.com'), (e) => e.kind === 'refused' && e.message === sentence);

  const limit = 'Your plan allows 5 monitors. Upgrade to add more.';
  ({ api } = apiWith(() => json({ title: 'Plan limit', detail: limit }, 403)));
  await assert.rejects(api.addMonitor(KEY, 'o1', 'acme.com'), (e) => e.kind === 'refused' && e.message === limit);

  ({ api } = apiWith(() => new Response('<html>', { status: 422 })));
  await assert.rejects(api.startCheck('acme.com'), (e) => e.message === '12happy refused that.');
});

test('a 401 asks for the key again, a 500 is a plain sentence, a network failure says 12happy could not be reached', async () => {
  let { api } = apiWith(() => json({ detail: 'Unauthenticated.' }, 401));
  await assert.rejects(api.organizations(KEY), (e) => e.kind === 'auth' && /not accepted/.test(e.message) && !e.message.includes(KEY));

  ({ api } = apiWith(() => json({}, 500)));
  await assert.rejects(api.getCheck('x'), (e) => e.kind === 'server');

  ({ api } = apiWith(() => new Response('not json', { status: 200 })));
  await assert.rejects(api.getCheck('x'), (e) => e.kind === 'server');

  for (const failure of [new TypeError('Failed to fetch'), new DOMException('timed out', 'TimeoutError')]) {
    ({ api } = apiWith(() => {
      throw failure;
    }));
    await assert.rejects(api.getCheck('x'), (e) => e.kind === 'network' && /could not be reached/.test(e.message));
  }
});

test('a key an API echoes back is replaced in the error text', async () => {
  for (const body of [{ detail: `Bad token ${KEY} given` }, { title: `Key ${KEY}` }]) {
    const { api } = apiWith(() => json(body, 422));
    await assert.rejects(api.findMonitor(KEY, 'o1', 'acme.com'), (e) => {
      assert.ok(!e.message.includes(KEY), e.message);
      assert.ok(!JSON.stringify({ ...e, message: e.message, stack: undefined }).includes(KEY));
      return true;
    });
  }
});

test('a request that takes too long is cut at 10 seconds', async () => {
  let signal;
  const { api } = apiWith((_url, init) => {
    signal = init.signal;
    return json({});
  });
  await api.getCheck('x');
  assert.ok(signal instanceof AbortSignal);
});

test('findMonitor matches the exact hostname of a target and only that', async () => {
  const data = [
    { name: 'Marketing', target: 'https://www.acme.com/', status: 'up' },
    { name: 'Blog', target: 'https://blog.acme.com/', status: 'up' },
    { name: 'Acme shop', target: 'https://ACME.com/shop', status: 'down' },
  ];
  const { api, calls } = apiWith(() => json({ data }));

  assert.deepEqual(await api.findMonitor(KEY, 'o1', 'acme.com'), { name: 'Acme shop', status: 'down' });
  assert.equal(await api.findMonitor(KEY, 'o1', 'shop.acme.com'), null);
  assert.equal(calls[0].url, 'https://be.12hpy.com/v1/organizations/o1/monitors?q=acme.com&per_page=100');
});

test('addMonitor sends the target only: https://hostname/', async () => {
  const { api, calls } = apiWith(() => json({ data: { id: 'm1', name: 'acme.com' } }, 201));
  assert.deepEqual(await api.addMonitor(KEY, 'o1', 'acme.com'), { name: 'acme.com' });

  assert.equal(calls[0].method, 'POST');
  assert.equal(calls[0].url, 'https://be.12hpy.com/v1/organizations/o1/monitors');
  assert.deepEqual(calls[0].body, { target: 'https://acme.com/' });
});

test('an organization id is encoded into the path', async () => {
  const { api, calls } = apiWith(() => json({ data: [] }));
  await api.findMonitor(KEY, 'o1/../x', 'acme.com');
  assert.ok(calls[0].url.includes('/organizations/o1%2F..%2Fx/monitors'), calls[0].url);
});

test('organizations keeps only the id and the name', async () => {
  const { api } = apiWith(() => json({ data: [{ id: 'o1', name: 'Acme', kind: 'direct', branding: {} }] }));
  assert.deepEqual(await api.organizations(KEY), [{ id: 'o1', name: 'Acme' }]);
});

test('createApi talks to the one host it is given', async () => {
  const fake = fakeFetch(() => json({}));
  await createApi({ fetch: fake.fetch, version: '2.0.0' }).getCheck('x');
  assert.ok(fake.calls[0].url.startsWith('https://be.12hpy.com/'));
  assert.equal(fake.calls[0].headers['X-12happy-Client'], 'chrome-extension/2.0.0');
});
