// The one place that builds requests to 12happy: the base URL, the client header,
// the timeout and the mapping of errors to a sentence. Nothing here logs, and the
// key goes only in the Authorization header: never in a URL, a message or an error.
import { hostOfTarget } from './host.js';
import { STORE } from './store.js';
import { retryLine } from './verdict.js';

export const API_BASE = 'https://be.12hpy.com';
export const CLIENT_HEADER = 'X-12happy-Client';
const TIMEOUT_MS = 10_000;
// The API knows our extension by this prefix, whatever the browser; the store follows it.
const suffix = STORE === 'chrome-extension' ? '' : ` (${STORE})`;

/** kind: rate | auth | refused | network | server. `message` is a sentence for a person. */
export class ApiError extends Error {
  constructor(kind, message, retryAfter = null) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.retryAfter = retryAfter;
  }
}

/** The text with every copy of the key replaced: an API that echoes a key back must not show it. */
const scrub = (text, key) => {
  const clean = String(text ?? '').slice(0, 300);
  return key ? clean.split(key).join('…') : clean;
};

/**
 * @param {{fetch: typeof fetch, version: string, base?: string}} deps
 */
export function createApi({ fetch, version, base = API_BASE }) {
  async function request(method, path, { body, key } = {}) {
    const headers = { Accept: 'application/json', [CLIENT_HEADER]: `chrome-extension/${version}${suffix}` };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (key) headers.Authorization = `Bearer ${key}`;

    let response;
    try {
      response = await fetch(`${base}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(TIMEOUT_MS),
        // No cookies, and a redirect is an error: the key never follows one to another host.
        credentials: 'omit',
        redirect: 'error',
        cache: 'no-store',
      });
    } catch {
      throw new ApiError('network', '12happy could not be reached. Check your connection and try again.');
    }

    if (response.ok) {
      try {
        return await response.json();
      } catch {
        throw new ApiError('server', '12happy answered with something unexpected. Try again in a minute.');
      }
    }

    if (response.status === 429) {
      const wait = Number(response.headers.get('Retry-After'));
      const seconds = Number.isFinite(wait) && wait > 0 ? wait : 60;
      throw new ApiError('rate', retryLine(seconds), seconds);
    }
    if (response.status === 401) {
      throw new ApiError('auth', 'Your API key was not accepted. Add it again on the options page.');
    }
    if (response.status === 403 || response.status === 404 || response.status === 422) {
      let sentence = '';
      try {
        const problem = await response.json();
        sentence = problem?.detail ?? problem?.title ?? '';
      } catch {
        // Not JSON: the generic sentence below.
      }
      throw new ApiError('refused', scrub(sentence, key) || '12happy refused that.');
    }
    throw new ApiError('server', '12happy had a problem. Try again in a minute.');
  }

  const org = (id) => `/v1/organizations/${encodeURIComponent(id)}`;

  return {
    /** The free check: the hostname only, no key. Answers {id, claim_token, status, reused?, age_seconds?}. */
    startCheck: (host) => request('POST', '/v1/checks/preview', { body: { url: host } }),

    getCheck: (id) => request('GET', `/v1/checks/preview/${encodeURIComponent(id)}`),

    /** [{id, name}] of the organizations the key can see. */
    async organizations(key) {
      const json = await request('GET', '/v1/organizations?per_page=100', { key });
      return (json.data ?? []).map((o) => ({ id: o.id, name: o.name }));
    },

    /**
     * The monitor already watching this hostname, as {name, status}, or null.
     * Only an exact hostname counts: acme.com and www.acme.com are two sites.
     */
    async findMonitor(key, orgId, host) {
      const json = await request('GET', `${org(orgId)}/monitors?q=${encodeURIComponent(host)}&per_page=100`, { key });
      const found = (json.data ?? []).find((m) => hostOfTarget(m.target) === host);
      return found ? { name: found.name, status: found.status } : null;
    },

    /** Add https://host/ and nothing else: the plan's interval and regions apply. Answers {name}. */
    async addMonitor(key, orgId, host) {
      const json = await request('POST', `${org(orgId)}/monitors`, { key, body: { target: `https://${host}/` } });
      return { name: (json.data ?? json).name };
    },
  };
}
