// The check itself: reuse a recent answer, else start one and poll about once a second,
// and stop at 20 seconds. Pure logic: the clock, the pause and the memory come in as
// arguments, so the tests run it without a browser or a network.

import { STORE } from './store.js';

export const POLL_MS = 1000;
export const GIVE_UP_MS = 20_000;
/** A repeat of the same hostname inside this is not asked again (the API reuses it for 90 s too). */
export const REUSE_MS = 90_000;

export const SIGNUP_URL = 'https://app.12hpy.com/signup';

/** The "Create a free account" link: sign-up carrying the check, so it becomes the first monitor. */
export function signupUrl(start) {
  const url = new URL(SIGNUP_URL);
  url.searchParams.set('claim', start.claim_token);
  url.searchParams.set('preview', start.id);
  url.searchParams.set('utm_source', STORE);
  if (STORE !== 'chrome-extension') url.searchParams.set('utm_campaign', 'world-stores');
  url.searchParams.set('utm_medium', 'listing');
  return url.toString();
}

/**
 * @param {object} p
 * @param {ReturnType<import('./api.js').createApi>} p.api
 * @param {{get(host: string): Promise<any>, set(host: string, value: any): Promise<void>}} p.memory
 * @param {string} p.host
 * @param {() => number} p.now
 * @param {(ms: number) => Promise<void>} p.sleep
 * @returns {Promise<{start: {id: string, claim_token: string}, result: any, ageSeconds: number | null, timedOut: boolean}>}
 *   Throws an ApiError (429, 422, a network error) for the caller to show as one line.
 */
export async function runCheck({ api, memory, host, now, sleep }) {
  const saved = await memory.get(host);
  if (saved && now() - saved.at < REUSE_MS) {
    return { start: saved.start, result: saved.result, ageSeconds: Math.floor((now() - saved.at) / 1000), timedOut: false };
  }

  const start = await api.startCheck(host);
  // The API reuses a check of the same address from under 90 s ago: show its age.
  const ageSeconds = start.reused ? (start.age_seconds ?? 0) : null;

  const began = now();
  let result = await api.getCheck(start.id);
  while (result.status === 'running') {
    if (now() - began >= GIVE_UP_MS) {
      return { start, result, ageSeconds, timedOut: true };
    }
    await sleep(POLL_MS);
    result = await api.getCheck(start.id);
  }

  await memory.set(host, {
    at: now() - (ageSeconds ?? 0) * 1000,
    start: { id: start.id, claim_token: start.claim_token },
    result,
  });
  return { start, result, ageSeconds, timedOut: false };
}
