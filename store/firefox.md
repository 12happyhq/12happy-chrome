# Firefox Add-ons (addons.mozilla.org) listing: draft

For the 12happy account owner to paste. Package: `npm run build`, then `dist/12happy-firefox-<version>.zip`.
Nothing here is submitted by the code or by CI.

- **How to distribute**: On this site
- **Platforms**: Firefox. Not Firefox for Android: it has not been tried there.
- **Source code needed?** No. The package is plain, readable JavaScript: nothing is minified or bundled.
- **Name** (manifest): Is It Down? Website Down Checker – 12happy
- **Add-on URL**: is-it-down-12happy
- **Summary**:
  Down for everyone or just you? Check the site on your tab from New York, Amsterdam and Tel Aviv, then add it to 12happy for alerts.
- **Categories**: Web Development; Alerts & Updates
- **Support email**: support@12hpy.com
- **Support website**: https://www.12hpy.com/?utm_source=firefox-addons&utm_medium=listing&utm_campaign=world-stores
- **License**: MIT
- **Privacy policy**: Yes. Paste the text under "Privacy policy text" below.
- **This add-on requires payment**: No

## Description

Is this site down for everyone, or just for you?

Click the icon. The add-on checks the site on your current tab from New York, Amsterdam and Tel Aviv, and shows you one headline, up or down, and a line per location with its status code and response time. No account needed.

With a free 12happy account and an API key (optional), the same popup adds the site to 12happy in one click, so you get an alert when it goes down. It also tells you when the site is already monitored.

What it sends: only the hostname of the tab you are on, only when you click. The page's path, your other tabs and what you type are not sent.

It checks https addresses only. A site that answers only on http, or on another port, is not covered.

The code is open: https://github.com/12happyhq/12happy-chrome

## Notes to reviewer

No account is needed to test: open any public website and click the toolbar icon. The popup shows the result in a few seconds.

- activeTab: the hostname of the tab the user clicked on. There are no content scripts and no background page.
- storage: the optional API key (storage.local, never synced) and a 90-second memory of the last check (storage.session).
- https://be.12hpy.com/*: our API, the only server it talks to.
- data_collection_permissions: browsingActivity is that hostname, sent on the click because the check is the add-on's one function. authenticationInfo is optional, for the API key, only if the user pastes one.
- There is no remote code. The package is the repository's `extension` folder, copied as it is, except for the store's name in lib/store.js and the manifest (scripts/build.mjs). Nothing is minified or bundled.
- The optional part, adding the site to an account, needs a 12happy API key. TEST KEY: (the owner pastes one here, made for a test account)

## Privacy policy text

When you click the icon, the 12happy add-on sends the hostname of the tab you are on (for example example.com, without the path, the query, the port or any sign-in details) to the 12happy API at be.12hpy.com, which checks that site. We keep the check for 2 days, without your IP address. Your IP address reaches us as with any web request, and we use it only to limit how many checks one connection can run.

If you add an API key, it is kept in this browser on your computer and sent only to be.12hpy.com, to look up and add your monitors. "Remove key" on the options page deletes it, and so does removing the add-on.

Every request carries a header that names the add-on, its version and the store it came from. It holds no information about you. Nothing is sent before you click. The add-on has no analytics, sets no cookies and shows no advertising. We don't sell or share what it sends.

Full policy: https://www.12hpy.com/privacy#chrome-extension

## Pictures

`store/images/`: 1-up, 2-down, 3-options (1280 x 800), taken from the extension itself.
