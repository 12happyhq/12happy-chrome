# Chrome Web Store listing: draft

For the 12happy account owner to paste into the Developer Dashboard. Written to match what the
extension does (`extension/`) and what `https://12hpy.com/privacy#chrome-extension` says. Nothing
here is submitted by the code or by CI.

## Item

- **Name** (manifest, since 1.0.1): Is It Down? Website Down Checker from 3 Locations – 12happy
- **Summary** (manifest `description`, 132 characters at most):
  Down for everyone or just you? Check the site on your tab from New York, Amsterdam and Tel Aviv, then add it to 12happy for alerts.
- **Category**: Developer Tools
- **Language**: English

## Description (the store's long description)

Click the icon to check the site on your current tab from New York, Amsterdam and Tel Aviv. You
see one headline (up or down, from how many locations) and a line per location with its status
code and response time.

With a free 12happy account and an API key (optional), the same popup adds the site to 12happy
in one click, and tells you when it is already monitored.

## Single purpose

Check whether the site on the current tab is up, and add it to the user's 12happy monitoring
account.

## Permission justifications

- **activeTab**: gives the address of the tab the user clicked the icon on, only at that click. The
  hostname of that tab is what gets checked. The extension has no other way to read a tab, and
  does not read any tab the user has not clicked.
- **storage**: keeps the optional API key in local storage on this computer (never synced), and a
  90-second memory of the last check for that hostname in session storage, so reopening the popup
  does not repeat the check.
- **Host permission `https://be.12hpy.com/*`**: the 12happy API, the only server the extension
  talks to: the free check, and with a key, the monitor lookup and Add.

No content scripts, no background page, no remote code (the code is the package, under the
default content security policy), no other permissions.

## Privacy practices (the dashboard's tab)

- **Privacy policy URL**: https://12hpy.com/privacy#chrome-extension
- **Does the extension use remote code?** No.
- **Data collected** (what a person's click sends to 12happy):
  - *Web history*: the hostname of the tab the user clicked the icon on (no path, query, port or
    sign-in details), to run the check. Kept 2 days, without the user's IP address.
  - *Authentication information*: the API key the user pastes, only if they do, sent only to
    be.12hpy.com in the Authorization header to look up and add monitors. Stored on the user's
    computer, never synced.
  - The user's IP address reaches the server as with any web request, and is used only to limit
    how many checks one connection can run. It is not stored with the check.
- **Certifications** (all three ticked): the data is not sold to third parties outside the approved
  use cases; not used or transferred for purposes unrelated to the extension's single purpose; not
  used or transferred to determine creditworthiness or for lending.

Limited Use statement (also in the privacy policy section): the use of information the extension
receives follows the Chrome Web Store User Data Policy, including the Limited Use requirements.

## Trader status

Declared under the company, as decided on the card. This file does not decide it.

## Assets (made from the real unpacked extension at QA time, not mocked)

- Icon: 128 x 128 (`extension/icons/icon-128.png`, the 12happy mark).
- Screenshots: up to 5, 1280 x 800: an up site, a down site, the 429 line, Add / Already monitored,
  the options page.
- Small promo tile: 440 x 280.
