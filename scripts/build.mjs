// The packages for the other stores, made from extension/: dist/<store>/ and dist/12happy-<store>-<version>.zip.
// Only two files differ from the Chrome package: manifest.json (Firefox) and lib/store.js (the store's name).
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const source = join(root, 'extension');

/** Opera and Naver Whale take the Chromium package as it is, so each needs only its name. */
export const STORES = { firefox: 'firefox-addons', edge: 'edge-addons', opera: 'opera-addons', whale: 'whale-store' };

/** Firefox's manifest: its own id, a name of at most 45 characters, and what a click sends. */
export function firefoxManifest(chrome) {
  const { options_page: page, ...rest } = chrome;
  return {
    ...rest,
    name: 'Is It Down? Website Down Checker – 12happy',
    options_ui: { page, open_in_tab: true },
    browser_specific_settings: {
      gecko: {
        id: 'extension@12hpy.com',
        // The first version that shows data_collection_permissions when the extension is installed.
        strict_min_version: '140.0',
        // The hostname of the tab, on a click; and the API key, only if the person adds one.
        data_collection_permissions: { required: ['browsingActivity'], optional: ['authenticationInfo'] },
      },
    },
  };
}

export function build(store, out = join(root, 'dist')) {
  const dir = join(out, store);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  cpSync(source, dir, { recursive: true });

  const file = join(dir, 'lib/store.js');
  writeFileSync(file, readFileSync(file, 'utf8').replace("'chrome-extension'", `'${STORES[store]}'`));

  const manifest = JSON.parse(readFileSync(join(source, 'manifest.json'), 'utf8'));
  if (store === 'firefox') writeFileSync(join(dir, 'manifest.json'), `${JSON.stringify(firefoxManifest(manifest), null, 2)}\n`);

  const zip = join(out, `12happy-${store}-${manifest.version}.zip`);
  rmSync(zip, { force: true });
  execFileSync('zip', ['-qrX', zip, '.', '-x', '.*', '-x', '*/.*'], { cwd: dir });
  return { dir, zip };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const store of Object.keys(STORES)) console.log(build(store).zip);
}
