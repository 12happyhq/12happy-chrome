# 12happy for Chrome, Edge and Firefox

<a href="https://www.producthunt.com/posts/12happy?utm_source=badge-featured&utm_medium=badge&ref=github-readme" target="_blank"><img src="https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1359880&theme=light" alt="12happy - Featured on Product Hunt" width="250" height="54" /></a>

Is this site down? Click the icon: the extension checks the site on your current tab from three
locations (New York, Amsterdam, Tel Aviv) and tells you what each one saw. If you add a 12happy
API key, it can also add the site to 12happy, and says "Already monitored" when it is there.

Plain JavaScript, Manifest V3, no build step, no dependencies. MIT licensed.

## What it asks Chrome for

| Permission | Why |
| --- | --- |
| `activeTab` | To read the address of the tab you clicked the icon on, and only then. |
| `storage` | To keep your API key (on this computer only) and a 90-second memory of the last check. |
| `https://be.12hpy.com/*` | The one server it talks to: the 12happy API. |

It has no content scripts, no background page, no access to your history or other tabs, and no
analytics. A test (`test/manifest.test.js`) fails if the manifest asks for anything else, loads
remote code, logs to the console, or uses synced storage.

## What leaves your browser

Nothing, until you click the icon. Then:

- **The hostname of the tab**, for example `example.com`. Never the path, the query, the port or
  any sign-in details in the address. Pages that are not public websites (`chrome://`, `file:`,
  `localhost`, IP addresses, single-word names) are refused with a sentence and no request.
- **With a key**: the key, in the `Authorization` header to `be.12hpy.com` only, and, when you
  click Add to 12happy, `https://hostname/` as the monitor's address.
- Every request carries `X-12happy-Client: chrome-extension/<version>`, followed in the other stores
  by the store's name, such as `(firefox-addons)`. A browser does not let an
  extension set its User-Agent, so 12happy counts the extension by this header.

Full wording: <https://12hpy.com/privacy#chrome-extension>.

## The API key

Optional. Make one in the 12happy console with **For the browser extension** (it can read your
organization and monitors, and add monitors). Paste it once on the options page (right-click the
icon, Options). It is kept in `chrome.storage.local`, so it stays on this computer and does not
sync to any account, and the page shows dots, never the key again.

A key that can add monitors can also change them. Make a key just for the extension, and revoke it
in the console when you remove the extension. **Remove key** on the options page deletes it here.

## Try it unpacked

1. Open `chrome://extensions` and turn on **Developer mode**.
2. **Load unpacked**, and choose the `extension` folder of this repository.
3. Open any website and click the 12happy icon.

## Tests

```
npm test
```

Node 22 or newer. No network: the 12happy API is faked, and so are the browser and the popup's
page. Unit tests cover the hostname rule, the verdict wording, polling and its 20-second stop,
the 90-second reuse, the 429, 422 and network messages, Add and Already monitored, where the key
is stored, and the manifest.

## Package it

```
npm run pack
```

This is `git archive` of the `extension` folder at `HEAD`, written to `12happy-chrome.zip`, so the
zip is exactly what is committed: commit first. Bump the version in `extension/manifest.json` and
`package.json` together (a test checks they match). Uploading the zip to the Chrome Web Store is
done by the 12happy account owner; the listing text, the permission justifications and the privacy
answers are in `store/`.

## The other stores

```
npm run build
```

This makes `dist/12happy-<store>-<version>.zip` for Firefox, Edge, Opera and Naver Whale from the same
`extension` folder. Two things differ, and a test checks that nothing else does: the store's name in
`lib/store.js` (it is the `utm_source` of the sign-up link), and for Firefox the manifest, which needs
an id, `options_ui`, a shorter name and a statement of what a click sends. Listing texts:
`store/firefox.md` and `store/edge.md`.

## Limits

- It checks `https://hostname/` only. A site that answers only on plain `http`, or on another
  port, is not covered, and the popup says only the site name is checked.
- The free check is shared and limited: ten checks per connection every ten minutes, and a shared
  hourly cap for the extension. Over a limit the popup says when to try again.
- Results are what three locations saw at that moment. They say nothing about the minutes before
  or after.
