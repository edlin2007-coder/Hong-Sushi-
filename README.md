# Hong Sushi original website

The owner requested restoration of the website as it appeared before the December
3 redesign. `index.html`, `menu.html`, `contact.html` and `maintenance.html` were
restored from commit `6279dcf`. The original Weebly layout, copy, four menu sheets,
fonts, theme scripts and images are retained. Do not regenerate these pages from
the rejected contact-card or introduction templates.

Only existing functional fixes are retained:

- Text links open `sms:+12365155265` instead of dialing the SMS number.
- Legacy ordering links use the same-site `checkstatus.html` entry.
- The original status-check screen keeps its appearance, but checks the current
  website and database through `https://www.hong-sushi.com/__backup/health` rather
  than the retired store-machine status file. It opens the main website only for
  a fresh, valid healthy result; failures and timeouts open the original maintenance
  page. The maintenance page retains the corrected phone and SMS links.

## Publishing

`node scripts/build.mjs` packages the five root HTML pages plus the original
`files/`, `uploads/` and `gdpr/` directories into `.site/`. It does not rewrite the
source HTML or download menu data, photos, contact records or customer records.
Scripts, tests and other development files are excluded from the publication.

`.github/workflows/backup-pages.yml` publishes source changes to GitHub Pages at
**https://hongsushi.ca**. The redesign's five-minute refresh schedule and generated
page sources have been removed so a later run cannot recreate that appearance.
The original `.github/workflows/uptime.yml` email alert remains unchanged and must
not be manually triggered without the owner's specific approval.

The original site still references its original Weebly CDN styles, scripts and
map. Those dependencies have not been redesigned or replaced as part of restoring
its appearance. The original Weebly customer-account bootstrap also requests a
server API that is absent on static GitHub Pages; this is a legacy limitation, not
an ordering backend. Customer ordering continues on the main Hong Sushi website.

## Outage routing

`edge/worker.mjs` remains deployed only to `hong-sushi.com/*` and
`www.hong-sushi.com/*`. Ordinary public HTML GET requests with origin outages go
to `https://hongsushi.ca/maintenance.html`; payment, order, account, API and
non-GET requests are not redirected or retried. No customer data is forwarded.
`https://www.hong-sushi.com/__backup/preview` safely exercises the fallback without
interrupting production or creating an order/payment.

The Worker deployment helper uses `CF_BACKUP_API_TOKEN`, `CF_BACKUP_ZONE_ID` and
optional `CF_BACKUP_WORKER_TOKEN`. Existing private deployment journals record the
new route IDs for a targeted rollback. Do not overwrite unrelated routes or DNS.

## Verification

```sh
node scripts/build.mjs
node --test tests/worker.test.mjs
# Requires Playwright, or PLAYWRIGHT_MODULE pointing to an installed package:
node tests/browser.cjs
```

Verify the original home/menu/contact appearance, original menu images, mobile
navigation, correct phone/SMS targets, healthy ordering navigation and failed or
stale health checks reaching the original maintenance page. Native contact links
are intercepted in tests; tests do not send messages, place calls or create orders.
