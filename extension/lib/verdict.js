// One headline and a line per location, from the regions the API answers with.
// Never "instant" or "real-time", and no promise about accuracy.

/** @typedef {{code: string, label: string, up: boolean | null, status_code: number | null, response_time_ms: number | null, error: string | null}} Region */

/** @param {Region[]} regions */
export function verdict(regions) {
  const list = Array.isArray(regions) ? regions : [];
  const answered = list.filter((r) => r.up === true || r.up === false);
  const down = answered.filter((r) => r.up === false).length;
  const missing = list.length - answered.length;

  let headline;
  let up = null;
  if (answered.length === 0) {
    headline = 'No location answered in time';
  } else if (down === 0) {
    up = true;
    headline = missing === 0 ? 'Up from all locations' : `Up from ${answered.length} of ${list.length} locations`;
  } else if (down === answered.length) {
    up = false;
    headline = missing === 0 ? 'Down from all locations' : `Down from ${answered.length} of ${list.length} locations`;
  } else {
    up = false;
    headline = missing === 0 ? `Down from ${down} of ${list.length} locations` : `Down from ${down} of ${answered.length} locations that answered`;
  }

  const lines = list.map((r) => {
    if (r.up !== true && r.up !== false) return { label: r.label, up: null, text: 'no answer in time' };
    const parts = [r.up ? 'up' : 'down'];
    if (r.status_code != null) parts.push(String(r.status_code));
    else if (!r.up && r.error) parts.push(String(r.error));
    if (r.response_time_ms != null) parts.push(`${r.response_time_ms} ms`);
    return { label: r.label, up: r.up, text: parts.join(', ') };
  });

  return { headline, up, lines };
}

/** The line for a 429: "Try again in a minute", or the Retry-After in minutes when longer. */
export function retryLine(seconds) {
  const minutes = Math.ceil(Number(seconds) / 60);
  return Number.isFinite(minutes) && minutes > 1 ? `Try again in ${minutes} minutes.` : 'Try again in a minute.';
}

/** "42 seconds ago", "3 minutes ago". */
export function ageLine(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  if (s < 90) return `${s} second${s === 1 ? '' : 's'} ago`;
  return `${Math.round(s / 60)} minutes ago`;
}
