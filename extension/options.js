// The options page: paste the API key once. It is checked by listing the organizations it can
// see, kept in storage.local, and never shown again: the page holds dots, not the key.
import { ApiError, createApi } from './lib/api.js';
import { createSettings } from './lib/settings.js';

const $ = (id) => document.getElementById(id);
const settings = createSettings(chrome.storage.local);
const api = createApi({ fetch: globalThis.fetch.bind(globalThis), version: chrome.runtime.getManifest().version });

function say(text) {
  $('message').textContent = text;
  $('message').hidden = text === '';
}

function draw(account) {
  const has = account !== null;
  $('saved').hidden = !has;
  $('remove').hidden = !has;
  $('choose').hidden = !has || account.orgs.length < 2;
  if (has) {
    $('org').replaceChildren(...account.orgs.map((o) => Object.assign(document.createElement('option'), { value: o.id, textContent: o.name, selected: o.id === account.orgId })));
    if (account.orgs.length === 1) say(`Monitors will be added to ${account.orgs[0].name}.`);
  } else {
    say('');
  }
}

$('form').addEventListener('submit', async (event) => {
  event.preventDefault();
  say('Checking the key…');
  try {
    draw(await settings.connect(api, $('key').value));
  } catch (error) {
    say(error instanceof ApiError ? error.message : '12happy could not be reached. Try again in a minute.');
  } finally {
    // Whatever happened, the key does not stay in the page.
    $('key').value = '';
  }
});

$('org').addEventListener('change', async () => {
  draw(await settings.choose($('org').value));
});

$('remove').addEventListener('click', async () => {
  await settings.remove();
  draw(null);
  say('The key is removed.');
});

draw(await settings.load());
