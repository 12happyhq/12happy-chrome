// The packages for Firefox, Edge, Opera and Whale: the Chrome code, with only the manifest and the store's name different.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { after, test } from 'node:test';
import { STORES, build } from '../scripts/build.mjs';

const out = mkdtempSync(join(tmpdir(), '12happy-build-'));
after(() => rmSync(out, { recursive: true, force: true }));
const source = new URL('../extension/', import.meta.url).pathname;
const walk = (dir, at = '') => readdirSync(join(dir, at), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(dir, join(at, e.name)) : [join(at, e.name)])).filter((f) => !f.split('/').at(-1).startsWith('.')).sort();
const chrome = JSON.parse(readFileSync(join(source, 'manifest.json'), 'utf8'));

for (const [store, name] of Object.entries(STORES)) {
  const { dir, zip } = build(store, out);

  test(`${store}: the same files, and only the store's name and Firefox's manifest differ`, () => {
    assert.deepEqual(walk(dir), walk(source));
    const differ = walk(source).filter((f) => !readFileSync(join(source, f)).equals(readFileSync(join(dir, f))));
    assert.deepEqual(differ, store === 'firefox' ? ['lib/store.js', 'manifest.json'] : ['lib/store.js']);
  });

  test(`${store}: the zip holds the manifest at its root and exactly those files`, () => {
    const listed = execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).split('\n').filter((f) => f && !f.endsWith('/')).sort();
    assert.deepEqual(listed, walk(source));
  });

  test(`${store}: the sign-up link and the client header name the store`, async () => {
    const { signupUrl } = await import(pathToFileURL(join(dir, 'lib/check.js')));
    const link = new URL(signupUrl({ id: 'p', claim_token: 'c' })).searchParams;
    assert.equal(link.get('utm_source'), name);
    assert.equal(link.get('utm_campaign'), 'world-stores');
    const { createApi } = await import(pathToFileURL(join(dir, 'lib/api.js')));
    let sent;
    await createApi({ version: '9.9.9', fetch: async (_, init) => { sent = init.headers; return new Response('{}'); } }).startCheck('example.com');
    // The prefix is what our API reads: it must stay the same in every store.
    assert.equal(sent['X-12happy-Client'], `chrome-extension/9.9.9 (${name})`);
  });
}

test('firefox: its manifest asks for nothing more than Chrome\'s, and says what a click sends', () => {
  const m = JSON.parse(readFileSync(join(out, 'firefox/manifest.json'), 'utf8'));
  assert.deepEqual(m.permissions, chrome.permissions);
  assert.deepEqual(m.host_permissions, chrome.host_permissions);
  assert.equal(m.version, chrome.version);
  assert.ok(m.name.length <= 45, `${m.name.length} characters`);
  assert.equal(m.options_page, undefined);
  assert.equal(m.options_ui.page, chrome.options_page);
  assert.deepEqual(m.browser_specific_settings.gecko.data_collection_permissions, { required: ['browsingActivity'], optional: ['authenticationInfo'] });
});

test('chrome: its own link and header have not changed', async () => {
  const { signupUrl } = await import('../extension/lib/check.js');
  const link = new URL(signupUrl({ id: 'p', claim_token: 'c' })).searchParams;
  assert.equal(link.get('utm_source'), 'chrome-extension');
  assert.equal(link.get('utm_campaign'), null);
});
