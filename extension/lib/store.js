// Which store this copy came from. scripts/build.mjs writes this file for the other stores; nothing else differs in the code.
// It is the utm_source of the sign-up link, and is added to the client header for every store but the first.
export const STORE = 'chrome-extension';
