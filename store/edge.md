# Microsoft Edge Add-ons listing: final text

For the 12happy account owner to paste in Partner Center. Package: `npm run build`, then
`dist/12happy-edge-<version>.zip`. Nothing here is submitted by the code or by CI.

- **Name and short description**: Edge reads both from the package.
- **Visibility**: Public. **Markets**: all.
- **Category**: Developer tools
- **Privacy policy URL**: https://www.12hpy.com/privacy#chrome-extension
- **Website**: https://www.12hpy.com/?utm_source=edge-addons&utm_medium=listing&utm_campaign=world-stores
- **Support contact**: support@12hpy.com
- **Mature content**: No
- **Logo**: `store/images/logo-300.png` (300 x 300)
- **Screenshots** (1280 x 800, in this order): `store/images/` 1-up, 2-down, 3-add, 4-options. In 3-add the site and the numbers are examples.
- **Small promotional tile**: `store/images/tile-440x280.png`
- **Large promotional tile**: `store/images/tile-1400x560.png`
- **Search terms**: website down checker; is it down; uptime monitor; site status; down for everyone; website monitoring; server status

The listing must not name another browser: Edge's rules forbid it.

## Description

Is this site down for everyone, or just for you?

Click the icon. The extension checks the site on your current tab from New York, Amsterdam and Tel Aviv, and shows you one headline, up or down, and a line per location with its status code and response time. No account needed.

With a free 12happy account and an API key (optional), the same popup adds the site to 12happy in one click, so you get an alert when it goes down. It also tells you when the site is already monitored.

What it sends: only the hostname of the tab you are on, only when you click, and your API key if you added one.

It checks https addresses only. A site that answers only on http, or on another port, is not covered.

## Privacy answers

- **Single purpose**: Check whether the site on the current tab is up, and add it to the user's 12happy monitoring account.
- **activeTab**: gives the address of the tab the user clicked the icon on, only at that click. Its hostname is what gets checked.
- **storage**: keeps the optional API key, with the names and IDs of the organizations it can see, on this computer; and recent results until the browser closes, so a repeat within 90 seconds is not checked again.
- **https://be.12hpy.com/***: the 12happy API, the only server the extension talks to: the check and, with a key, looking the site up among the user's monitors and adding it.
- **Remote code**: No.
- **Data**: web history (the hostname only, on a click); authentication information (the API key, only if the user pastes one).

## Notes for certification

No account is needed for the check. The optional part, adding the site to an account, needs a 12happy API key. TEST KEY: (the owner pastes one here, made for a test account). Open any public website and click the 12happy icon: the result appears in a few seconds. If it says "Try again in a minute", the free check's limit for that connection was reached.
