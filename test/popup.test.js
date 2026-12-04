// popup.js end to end against a fake page, a fake chrome and a fake 12happy: what it shows,
// and above all what it sends. No browser, no network.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { THREE_UP, fakeArea, fakeFetch, json, region } from './helpers.js';

const IDS = ['host', 'headline', 'note', 'lines', 'monitored', 'message', 'add', 'signup', 'options', 'scope'];

function fakeDocument() {
  const make = (id) => ({
    id, textContent: '', hidden: id !== 'host' && id !== 'options' && id !== 'scope' ? true : false, className: '', href: '#', disabled: false, children: [],
    listeners: {},
    addEventListener(type, fn) { this.listeners[type] = fn; },
    append(...nodes) { this.children.push(...nodes); },
    replaceChildren(...nodes) { this.children = nodes; },
  });
  const els = Object.fromEntries(IDS.map((id) => [id, make(id)]));
  return { els, getElementById: (id) => els[id], createElement: () => make('x') };
}

let n = 0;
async function openPopup({ tabUrl, account = null, handler, session = fakeArea() }) {
  const document = fakeDocument();
  const fake = fakeFetch(handler ?? (() => json({})));
  const local = fakeArea();
  if (account) local.data.account = account;
  let optionsOpened = 0;

  Object.assign(globalThis, {
    document,
    fetch: fake.fetch,
    chrome: {
      tabs: { query: async () => [{ url: tabUrl }] },
      runtime: { getManifest: () => ({ version: '1.0.0' }), openOptionsPage: () => { optionsOpened += 1; } },
      storage: { local, session, sync: { get: () => { throw new Error('sync used'); }, set: () => { throw new Error('sync used'); } } },
    },
  });
  await import(`../extension/popup.js?run=${n++}`);
  // main() is async and not awaited by the module: wait for it to settle.
  for (let i = 0; i < 50; i++) await new Promise((r) => setImmediate(r));
  return { els: document.els, calls: fake.calls, local, session, optionsOpened: () => optionsOpened };
}

const ACCOUNT = { key: 'sk_live_popup_secret_key', orgs: [{ id: 'o1', name: 'Acme' }], orgId: 'o1' };

/** 12happy as the popup meets it. */
const service = ({ monitors = [], regions = THREE_UP } = {}) => (url, init) => {
  if (url.endsWith('/v1/checks/preview')) return json({ id: 'pre_1', claim_token: 'chk_1', status: 'running' }, 202);
  if (url.includes('/v1/checks/preview/')) return json({ status: 'done', regions });
  if (init.method === 'POST') {
    monitors.push({ name: 'acme.com', target: 'https://acme.com/', status: 'unknown' });
    return json({ data: monitors.at(-1) }, 201);
  }
  return json({ data: monitors });
};

test('a browser page sends nothing and says why', async () => {
  for (const tabUrl of ['chrome://extensions', 'http://localhost:3000/', 'http://10.0.0.1/', undefined]) {
    const p = await openPopup({ tabUrl, account: ACCOUNT, handler: service() });
    assert.equal(p.calls.length, 0, `${tabUrl} sent a request`);
    assert.equal(p.els.message.hidden, false);
    assert.equal(p.els.signup.hidden, true);
    assert.equal(p.els.add.hidden, true);
  }
});

test('with no key: the check from the hostname only, a headline, a line per location and the sign-up link', async () => {
  const p = await openPopup({ tabUrl: 'https://user:pw@Acme.com:8443/a/b?token=abc#x', handler: service() });

  assert.equal(p.els.host.textContent, 'acme.com');
  assert.equal(p.els.headline.textContent, 'Up from all locations');
  assert.equal(p.els.lines.children.length, 3);
  assert.deepEqual(p.calls.map((c) => `${c.method} ${c.url}`), ['POST https://be.12hpy.com/v1/checks/preview', 'GET https://be.12hpy.com/v1/checks/preview/pre_1']);
  assert.deepEqual(p.calls[0].body, { url: 'acme.com' });
  for (const c of p.calls) {
    assert.equal(c.headers.Authorization, undefined);
    for (const leaked of ['pw', '8443', 'token', '/a/b']) assert.ok(!JSON.stringify(c).includes(leaked), `${leaked} left the browser`);
  }
  const signup = new URL(p.els.signup.href);
  assert.equal(p.els.signup.hidden, false);
  assert.equal(signup.searchParams.get('claim'), 'chk_1');
  assert.equal(signup.searchParams.get('utm_source'), 'chrome-extension');
  assert.equal(p.els.add.hidden, true);
});

test('with a key and the site not monitored: Add sends one POST with the target only', async () => {
  const p = await openPopup({ tabUrl: 'https://acme.com/pricing', account: ACCOUNT, handler: service() });

  assert.equal(p.els.add.hidden, false);
  assert.equal(p.els.signup.hidden, true);
  assert.equal(p.calls.filter((c) => c.method === 'POST' && c.url.includes('/monitors')).length, 0, 'added before the click');

  await p.els.add.listeners.click();

  const posts = p.calls.filter((c) => c.method === 'POST' && c.url.includes('/monitors'));
  assert.equal(posts.length, 1);
  assert.deepEqual(posts[0].body, { target: 'https://acme.com/' });
  assert.equal(posts[0].headers.Authorization, `Bearer ${ACCOUNT.key}`);
  assert.equal(p.els.monitored.textContent, 'Added to 12happy: acme.com');
  assert.equal(p.els.add.hidden, true);
});

test('with a key and the site already monitored: Already monitored, name and status, and no Add', async () => {
  const p = await openPopup({ tabUrl: 'https://acme.com/', account: ACCOUNT, handler: service({ monitors: [{ name: 'Acme site', target: 'https://acme.com/', status: 'down' }] }) });

  assert.equal(p.els.monitored.textContent, 'Already monitored: Acme site, down');
  assert.equal(p.els.add.hidden, true);
  assert.equal(p.calls.filter((c) => c.method === 'POST' && c.url.includes('/monitors')).length, 0);
});

test('a down site shows the down headline with the failing location', async () => {
  const regions = [region('nyc', 'New York', true), region('ams', 'Amsterdam', false, 500, 380), region('tlv', 'Tel Aviv', true)];
  const p = await openPopup({ tabUrl: 'https://acme.com/', handler: service({ regions }) });

  assert.equal(p.els.headline.textContent, 'Down from 1 of 3 locations');
  assert.equal(p.els.headline.className, 'headline down');
});

test('a 429 is one line, never an error page, and there is no sign-up link without a check', async () => {
  const p = await openPopup({ tabUrl: 'https://acme.com/', handler: () => json({ detail: 'x' }, 429, { 'Retry-After': '30' }) });

  assert.equal(p.els.message.textContent, 'Try again in a minute.');
  assert.equal(p.els.message.hidden, false);
  assert.equal(p.els.signup.hidden, true);
});

test('a 429 with a longer Retry-After says the minutes', async () => {
  const p = await openPopup({ tabUrl: 'https://acme.com/', handler: () => json({ detail: 'x' }, 429, { 'Retry-After': '600' }) });
  assert.equal(p.els.message.textContent, 'Try again in 10 minutes.');
});

test('a 422 shows the API sentence', async () => {
  const sentence = "Private and internal addresses can't be checked.";
  const p = await openPopup({ tabUrl: 'https://acme.com/', handler: () => json({ detail: sentence }, 422) });
  assert.equal(p.els.message.textContent, sentence);
});

test('a network failure says 12happy could not be reached', async () => {
  const p = await openPopup({ tabUrl: 'https://acme.com/', handler: () => { throw new TypeError('Failed to fetch'); } });
  assert.match(p.els.message.textContent, /could not be reached/);
});

test('the same site again within 90 seconds shows the earlier result and its age without a request', async () => {
  const handler = service();
  const session = fakeArea();
  const first = await openPopup({ tabUrl: 'https://acme.com/', handler, session });
  assert.ok(first.calls.length > 0);
  assert.ok(session.data['check:acme.com'], 'the first popup left nothing in the session memory');

  // The browser keeps chrome.storage.session between two clicks on the icon.
  const second = await openPopup({ tabUrl: 'https://acme.com/', handler, session });

  assert.equal(second.calls.length, 0, 'a request was sent for a reused result');
  assert.equal(second.els.headline.textContent, 'Up from all locations');
  assert.match(second.els.note.textContent, /^Checked \d+ seconds? ago\.$/);
  // The sign-up link still carries the earlier check.
  assert.equal(new URL(second.els.signup.href).searchParams.get('claim'), 'chk_1');

  // Another site is asked.
  const other = await openPopup({ tabUrl: 'https://other.com/', handler, session });
  assert.ok(other.calls.length > 0);
});

test('a failing lookup is shown and the check is still there', async () => {
  const p = await openPopup({
    tabUrl: 'https://acme.com/',
    account: ACCOUNT,
    handler: (url, init) => (url.includes('/monitors') ? json({ detail: 'Unauthenticated.' }, 401) : service()(url, init)),
  });

  assert.equal(p.els.headline.textContent, 'Up from all locations');
  assert.match(p.els.message.textContent, /not accepted/);
  assert.ok(!p.els.message.textContent.includes(ACCOUNT.key));
  assert.equal(p.els.add.hidden, true);
});
