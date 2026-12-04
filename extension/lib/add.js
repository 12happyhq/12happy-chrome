// "Add to 12happy", with the duplicate guard in the extension (the API has no rule that
// refuses a second monitor on the same address): look the hostname up first, and send
// nothing when it is already there.

const WORDS = { up: 'up', down: 'down', paused: 'paused', degraded: 'slow', unknown: 'waiting for its first check' };

/** "Already monitored: Acme, up". */
export const alreadyLine = (monitor) => `Already monitored: ${monitor.name}, ${WORDS[monitor.status] ?? monitor.status}`;

/**
 * @param {ReturnType<import('./api.js').createApi>} api
 * @param {{key: string, orgId: string}} account
 * @returns {Promise<{state: 'already', monitor: {name: string, status: string}} | {state: 'added', monitor: {name: string}}>}
 */
export async function addIfNew(api, account, host) {
  const existing = await api.findMonitor(account.key, account.orgId, host);
  if (existing) return { state: 'already', monitor: existing };
  return { state: 'added', monitor: await api.addMonitor(account.key, account.orgId, host) };
}
