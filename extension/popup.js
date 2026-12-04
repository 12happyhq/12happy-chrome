// The popup. Nothing is sent until the person clicks the icon (that opens this page): the
// tab's hostname goes to 12happy's check, and with a key the same hostname is looked up in
// the organization. Everything shown is set with textContent: no markup from the network.
import { addIfNew, alreadyLine } from './lib/add.js';
import { ApiError, createApi } from './lib/api.js';
import { runCheck, signupUrl } from './lib/check.js';
import { hostOf } from './lib/host.js';
import { createMemory, createSettings } from './lib/settings.js';
import { ageLine, verdict } from './lib/verdict.js';

const $ = (id) => document.getElementById(id);
const show = (id, text) => {
  $(id).textContent = text;
  $(id).hidden = false;
};
const sentence = (error) => (error instanceof ApiError ? error.message : '12happy could not be reached. Try again in a minute.');

function render(done) {
  const v = verdict(done.result.regions);
  show('headline', v.headline);
  $('headline').className = `headline${v.up === true ? ' up' : v.up === false ? ' down' : ''}`;

  const lines = $('lines');
  lines.replaceChildren();
  for (const line of v.lines) {
    const item = document.createElement('li');
    const label = document.createElement('span');
    label.textContent = line.label;
    const text = document.createElement('span');
    text.textContent = line.text;
    if (line.up !== null) text.className = line.up ? 'up' : 'down';
    item.append(label, text);
    lines.append(item);
  }

  if (done.ageSeconds !== null) show('note', `Checked ${ageLine(done.ageSeconds)}.`);
  else if (done.timedOut) show('note', 'Some locations had not answered after 20 seconds.');
}

async function main() {
  $('options').addEventListener('click', (event) => {
    event.preventDefault();
    chrome.runtime.openOptionsPage();
  });

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const { host, refusal } = hostOf(tab?.url);
  if (refusal) {
    show('message', refusal);
    $('scope').hidden = true;
    return;
  }
  show('host', host);

  const api = createApi({ fetch: globalThis.fetch.bind(globalThis), version: chrome.runtime.getManifest().version });
  const settings = createSettings(chrome.storage.local);
  const memory = createMemory(chrome.storage.session);
  const account = await settings.load();

  show('headline', 'Checking…');
  // The check and the lookup run side by side: one failing does not hide the other.
  const lookup = account ? api.findMonitor(account.key, account.orgId, host) : Promise.resolve(null);
  lookup.catch(() => {});

  let done;
  try {
    done = await runCheck({ api, memory, host, now: Date.now, sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)) });
    render(done);
  } catch (error) {
    $('headline').hidden = true;
    show('message', sentence(error));
  }

  if (!account) {
    if (done) {
      $('signup').href = signupUrl(done.start);
      $('signup').hidden = false;
    }
    return;
  }

  try {
    const monitor = await lookup;
    if (monitor) {
      show('monitored', alreadyLine(monitor));
      return;
    }
  } catch (error) {
    show('message', sentence(error));
    return;
  }

  $('add').hidden = false;
  $('add').addEventListener('click', async () => {
    $('add').disabled = true;
    $('message').hidden = true;
    try {
      const outcome = await addIfNew(api, account, host);
      show('monitored', outcome.state === 'already' ? alreadyLine(outcome.monitor) : `Added to 12happy: ${outcome.monitor.name}`);
      $('add').hidden = true;
    } catch (error) {
      show('message', sentence(error));
      $('add').disabled = false;
    }
  });
}

main();
