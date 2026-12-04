// The manifest and the source are held to the exact list a Chrome Web Store review checks:
// the permissions, the one host, no scripts injected into pages, no remote code, no console
// output, no synced storage. A change to any of them has to change this file in the same commit.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const ext = join(root, 'extension');
const manifest = JSON.parse(readFileSync(join(ext, 'manifest.json'), 'utf8'));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const files = walk(ext);
const sources = files.filter((f) => /\.(js|html|css|json)$/.test(f)).map((f) => [f.slice(ext.length + 1), readFileSync(f, 'utf8')]);
// Code without its comments: a comment may name what the code must not do.
const strip = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/<!--[\s\S]*?-->/g, '');
const code = sources.filter(([name]) => /\.(js|html)$/.test(name)).map(([name, text]) => [name, strip(text)]);

test('manifest version 3, and the version is the package version', () => {
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.version, pkg.version);
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
});

test('exactly the permissions and the one host that are justified', () => {
  assert.deepEqual([...manifest.permissions].sort(), ['activeTab', 'storage']);
  assert.deepEqual(manifest.host_permissions, ['https://be.12hpy.com/*']);
  for (const key of ['optional_permissions', 'optional_host_permissions']) assert.equal(manifest[key], undefined, key);
});

test('nothing runs in a page and nothing runs before the click', () => {
  for (const key of ['content_scripts', 'web_accessible_resources', 'externally_connectable', 'background', 'commands', 'omnibox', 'devtools_page', 'side_panel', 'declarative_net_request', 'chrome_url_overrides', 'sandbox']) {
    assert.equal(manifest[key], undefined, `manifest has ${key}`);
  }
  assert.ok(!manifest.permissions.some((p) => ['tabs', 'scripting', 'alarms', 'webRequest', 'cookies', 'history', 'identity'].includes(p)));
});

test('no content security policy that loosens the default: no remote code, no eval, no inline script', () => {
  assert.equal(manifest.content_security_policy, undefined);
  for (const [name, text] of code) {
    assert.doesNotMatch(text, /\beval\s*\(/, `${name} calls eval`);
    assert.doesNotMatch(text, /new Function\s*\(/, `${name} builds a function from text`);
    assert.doesNotMatch(text, /\bimportScripts\b/, name);
    assert.doesNotMatch(text, /\bimport\s*\(/, `${name} imports dynamically`);
    assert.doesNotMatch(text, /<script(?![^>]*\bsrc=)/i, `${name} has an inline script`);
    assert.doesNotMatch(text, /\son[a-z]+\s*=\s*["']/i, `${name} has an inline handler`);
    assert.doesNotMatch(text, /<script[^>]*src=["']https?:/i, `${name} loads a remote script`);
    assert.doesNotMatch(text, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/, `${name} writes markup`);
  }
});

test('every import is a file of the extension', () => {
  for (const [name, text] of code.filter(([n]) => n.endsWith('.js'))) {
    for (const [, from] of text.matchAll(/^\s*import\s[^;]*?from\s+['"]([^'"]+)['"]/gm)) {
      assert.match(from, /^\.\.?\//, `${name} imports ${from}`);
    }
  }
});

test('no console output, which could carry a key or an address', () => {
  for (const [name, text] of code) assert.doesNotMatch(text, /\bconsole\s*\./, `${name} uses console`);
});

test('the key is in local storage and never in synced storage, cookies or web storage', () => {
  for (const [name, text] of code) {
    assert.doesNotMatch(text, /storage\s*\.\s*sync/, `${name} uses synced storage`);
    assert.doesNotMatch(text, /localStorage|sessionStorage|indexedDB|document\.cookie/, name);
  }
  const settings = readFileSync(join(ext, 'lib/settings.js'), 'utf8');
  assert.match(settings, /storage\.local/);
});

test('the only addresses in the code are 12happy\'s own', () => {
  const allowed = new Set(['be.12hpy.com', 'app.12hpy.com', '12hpy.com']);
  for (const [name, text] of code) {
    for (const [, host] of text.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)) {
      if (host === 'www.w3.org') continue;
      assert.ok(allowed.has(host.toLowerCase()), `${name} names ${host}`);
    }
  }
});

test('the popup and the options page are there, with the four icons', () => {
  assert.ok(existsSync(join(ext, manifest.action.default_popup)));
  assert.ok(existsSync(join(ext, manifest.options_page)));
  for (const size of ['16', '32', '48', '128']) {
    assert.ok(existsSync(join(ext, manifest.icons[size])), `icon ${size}`);
    assert.equal(manifest.action.default_icon[size], manifest.icons[size]);
  }
});

test('every file an HTML page names exists', () => {
  for (const [name, text] of code.filter(([n]) => n.endsWith('.html'))) {
    for (const [, ref] of text.matchAll(/(?:src|href)="([^"#]+)"/g)) {
      if (/^https?:/.test(ref) || ref === '#') continue;
      assert.ok(existsSync(join(ext, ref)), `${name} names ${ref}, which is not there`);
    }
  }
});

test('the extension folder holds only what ships: no tests, store text or dependencies', () => {
  for (const f of files) assert.doesNotMatch(f.slice(ext.length + 1), /^(test|store|node_modules)\b|\.test\.js$|package\.json$/);
});

test('the listing description fits the Web Store limit', () => {
  assert.ok(manifest.description.length <= 132, `${manifest.description.length} characters`);
  assert.ok(manifest.name.length <= 75);
});

test('importing the library sends nothing: no request leaves before a click', async () => {
  const real = globalThis.fetch;
  let sent = 0;
  globalThis.fetch = () => {
    sent += 1;
    throw new Error('a request at load');
  };
  try {
    for (const m of ['api', 'add', 'check', 'host', 'settings', 'verdict']) await import(`../extension/lib/${m}.js`);
  } finally {
    globalThis.fetch = real;
  }
  assert.equal(sent, 0);
});

test('only popup.js and options.js start work, and popup.js starts on the click that opens it', () => {
  const popup = strip(readFileSync(join(ext, 'popup.js'), 'utf8'));
  // The popup hands the browser's fetch to the api module and never calls it itself.
  assert.doesNotMatch(popup, /fetch\s*\(/);
  assert.match(popup, /chrome\.tabs\.query\(\{ active: true, currentWindow: true \}\)/);
  // In the library only api.js touches the network.
  for (const [name, text] of code.filter(([n]) => n.startsWith('lib/') && n !== 'lib/api.js')) {
    assert.doesNotMatch(text, /fetch/, `${name} fetches`);
  }
});
