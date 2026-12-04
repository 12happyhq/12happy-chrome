// Which part of a tab's address leaves the browser: its hostname and nothing else.
// The scheme, path, query, port and sign-in details are dropped here, so no other
// module ever holds them. An address that is not a public website name is refused
// with a sentence and no request (the API would refuse it too, but the address
// should not leave the browser to find that out).

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

const refuse = (message) => ({ host: null, refusal: message });

/** @param {string | undefined} tabUrl @returns {{host: string, refusal: null} | {host: null, refusal: string}} */
export function hostOf(tabUrl) {
  let url;
  try {
    url = new URL(String(tabUrl ?? ''));
  } catch {
    return refuse('There is no website on this tab to check.');
  }
  if (url.protocol === 'file:') return refuse('A file on your computer cannot be checked.');
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return refuse('This is a browser page, not a website, so there is nothing to check.');
  }

  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (host.startsWith('[') || IPV4.test(host)) {
    return refuse('This address is an IP address. 12happy checks websites by name.');
  }
  if (host === 'localhost' || host.endsWith('.localhost')) {
    return refuse('localhost is on your own computer, so 12happy cannot reach it.');
  }
  if (!host.includes('.')) {
    return refuse('This is a private name, not a public website, so 12happy cannot reach it.');
  }
  return { host, refusal: null };
}

/** The hostname inside a monitor's target ("https://acme.com/x", "acme.com:8080"), lower case. */
export function hostOfTarget(target) {
  const text = String(target ?? '').trim();
  try {
    return new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`).hostname.toLowerCase().replace(/\.$/, '');
  } catch {
    return '';
  }
}
