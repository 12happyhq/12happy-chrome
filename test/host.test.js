import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hostOf, hostOfTarget } from '../extension/lib/host.js';

test('only the hostname is kept: scheme, path, query, port and sign-in details are dropped', () => {
  assert.deepEqual(hostOf('https://user:secret@Sub.Acme.com:8443/a/b?token=abc#frag'), { host: 'sub.acme.com', refusal: null });
  assert.equal(hostOf('http://acme.com./').host, 'acme.com');
  assert.equal(hostOf('https://xn--bcher-kva.example/').host, 'xn--bcher-kva.example');
  assert.equal(hostOf('https://bücher.example/').host, 'xn--bcher-kva.example');
});

test('a hostname is all that the result holds', () => {
  const result = hostOf('https://user:secret@acme.com:8443/private/path?token=abc#frag');
  for (const leaked of ['secret', 'user', '8443', 'private', 'token', 'frag', 'https']) {
    assert.ok(!JSON.stringify(result).includes(leaked), `${leaked} leaked into ${JSON.stringify(result)}`);
  }
});

for (const [what, url] of [
  ['a browser page', 'chrome://extensions'],
  ['about:blank', 'about:blank'],
  ['an extension page', 'chrome-extension://abcdefghijklmnop/popup.html'],
  ['a file', 'file:///C:/Users/me/doc.html'],
  ['ftp', 'ftp://acme.com/'],
  ['localhost', 'http://localhost:3000/'],
  ['a .localhost name', 'http://app.localhost/'],
  ['an IPv4 address', 'http://127.0.0.1/'],
  ['a private IPv4 address', 'http://192.168.1.10:8080/'],
  ['an odd IPv4 spelling', 'http://0x7f.1/'],
  ['an IPv6 address', 'http://[::1]/'],
  ['a single-label name', 'http://intranet/'],
  ['nothing', ''],
  ['undefined', undefined],
  ['text', 'not a url'],
]) {
  test(`refuses ${what} with a sentence and no host`, () => {
    const result = hostOf(url);
    assert.equal(result.host, null);
    assert.match(result.refusal, /\S+ \S+ \S+/);
  });
}

test('the hostname inside a monitor target', () => {
  assert.equal(hostOfTarget('https://Acme.com/x?y=1'), 'acme.com');
  assert.equal(hostOfTarget('acme.com'), 'acme.com');
  assert.equal(hostOfTarget('acme.com:8080'), 'acme.com');
  assert.equal(hostOfTarget('https://www.acme.com/'), 'www.acme.com');
  assert.equal(hostOfTarget(''), '');
  assert.equal(hostOfTarget(null), '');
});
