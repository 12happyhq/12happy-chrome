// A fake fetch that records what it was asked and answers from a handler. No network anywhere.
import { createApi } from '../extension/lib/api.js';

export const VERSION = '1.0.0';

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

/** @param {(url: string, init: RequestInit) => Response | Promise<Response>} handler */
export function fakeFetch(handler) {
  const calls = [];
  const fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init, method: init.method ?? 'GET', headers: init.headers ?? {}, body: init.body === undefined ? undefined : JSON.parse(init.body) });
    return handler(String(url), init);
  };
  return { fetch, calls };
}

export function apiWith(handler) {
  const fake = fakeFetch(handler);
  return { api: createApi({ fetch: fake.fetch, version: VERSION }), calls: fake.calls };
}

/** A chrome.storage area in memory. */
export function fakeArea() {
  const data = {};
  const writes = [];
  return {
    data,
    writes,
    get: async (key) => (key in data ? { [key]: structuredClone(data[key]) } : {}),
    set: async (items) => {
      writes.push(structuredClone(items));
      Object.assign(data, structuredClone(items));
    },
    remove: async (key) => {
      delete data[key];
    },
  };
}

export const region = (code, label, up, status = 200, ms = 120) => ({
  code,
  label,
  up,
  status_code: up === null ? null : status,
  response_time_ms: up === null ? null : ms,
  error: up === null ? 'No answer from this region in time.' : null,
});

export const THREE_UP = [region('nyc', 'New York', true), region('ams', 'Amsterdam', true), region('tlv', 'Tel Aviv', true)];
