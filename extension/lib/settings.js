// The API key and the organization it adds to. Kept in chrome.storage.local: on this
// computer only, never in storage that syncs to a Google account, and never anywhere
// but the Authorization header of a request to 12happy (see api.js).
import { ApiError } from './api.js';

const ITEM = 'account';

/** @param {{get(k: string): Promise<any>, set(o: object): Promise<void>, remove(k: string): Promise<void>}} local chrome.storage.local */
export function createSettings(local) {
  const read = async () => (await local.get(ITEM))[ITEM] ?? null;

  return {
    /** {key, orgs: [{id, name}], orgId} or null when there is no key. */
    load: read,

    /**
     * Checks the key by listing its organizations, and saves it only if that works.
     * One organization is chosen at once; with several the first is kept until `choose`.
     */
    async connect(api, key) {
      const clean = String(key ?? '').trim();
      if (!/^\S{8,512}$/.test(clean)) throw new ApiError('refused', 'Paste the whole API key, with no spaces.');
      const orgs = await api.organizations(clean);
      if (orgs.length === 0) throw new ApiError('refused', 'This key cannot see any organization.');
      const account = { key: clean, orgs, orgId: orgs[0].id };
      await local.set({ [ITEM]: account });
      return account;
    },

    async choose(orgId) {
      const account = await read();
      if (!account || !account.orgs.some((o) => o.id === orgId)) return account;
      const next = { ...account, orgId };
      await local.set({ [ITEM]: next });
      return next;
    },

    /** "Remove key": the key and the organization, both. */
    remove: () => local.remove(ITEM),
  };
}

/** The per-hostname memory of a recent check, for 90 seconds: gone when the browser closes. */
export function createMemory(session) {
  const id = (host) => `check:${host}`;
  return {
    get: async (host) => (await session.get(id(host)))[id(host)] ?? null,
    set: (host, value) => session.set({ [id(host)]: value }),
  };
}
