# Hong Sushi website

This site keeps the original Birdseye layout and sushi photograph restored from
commit `6279dcf`: Home, Menu, Contact and the separate maintenance screen. The owner
approved small visual and usability refinements on that foundation, not a new
contact-card design or a copy of the live product catalogue.

`files/refresh.css` adds scoped typography, spacing and button refinements. The
existing photograph and four original menu sheets are unchanged. The menu sheets
are shown in full with accessible links to enlarge them, and an online-menu link.
The location section has readable contact details, directions and a Google map.
`files/refresh.js` makes mobile navigation immediate, keyboard-accessible and
usable independently of the legacy theme's delayed menu handlers. No order or
payment processing happens on this static website.

Text links use `sms:+12365155265`, and calls use `tel:+16042983111`. Ordering links
use `checkstatus.html`, which checks the current website and database with a
4.5-second timeout. Only a fresh healthy result opens the main website; failures
open the maintenance card. Its message says online ordering is temporarily
unavailable and offers call, text, retry and home links.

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

### Cloudflare Pages migration (2026-12-06)

The unchanged static site is also deployed to the **`hongsushi`** Pages project:

- Published Pages URL: `https://hongsushi.pages.dev`
- Preview: `https://migration-preview.hongsushi.pages.dev`
- Requested custom domain: `www.hongsushi.ca`, registered with Pages and awaiting
  the external DNS change. Do not report the custom domain as migrated until its
  DNS and Pages certificate status have been verified.

The current authoritative DNS is at Netfirms. The smallest cutover is to change
the **existing `www` CNAME** from `edlin2007-coder.github.io` to
`hongsushi.pages.dev`, after testing the Pages deployment. Leave the apex
`hongsushi.ca` GitHub A records and unrelated DNS records alone. The apex and
existing outage fallback continue to work on GitHub. Moving the apex as well
requires a Cloudflare DNS zone, a complete DNS inventory and a nameserver change;
it is not accomplished by the `www` CNAME change.

Rollback: restore the original `www` CNAME above and verify GitHub's existing
HTTPS/custom-domain configuration. Do not delete the GitHub site or its CNAME.
Pre-migration source, DNS and GitHub Pages snapshots and validation reports are
kept outside the repository in the private deployment journal.

Pages is a static-only Direct Upload project: no Functions, database, R2 bucket,
paid Workers upgrade or POS deployment is involved. Build with
`node scripts/build.mjs --cloudflare`. This includes the hosting-only `_headers`
and `404.html` files from `hosting/cloudflare/`. The headers preserve the MIME
types of the three original `.js@timestamp` scripts; the 404 prevents Pages from
treating missing URLs as an SPA home page. The five original pages, image files,
styles and scripts are copied unchanged. Pages canonicalizes `.html` paths to
extensionless URLs automatically; existing `.html` links still resolve.

Use a Pages Edit API token for the correct Cloudflare account in environment
variables `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`; never add a token to
source control or command arguments. Wrangler 4.171.0 was used for this release:

```sh
node scripts/build.mjs --cloudflare
node --test tests/worker.test.mjs
npx --yes wrangler@4.171.0 pages deploy .site --project-name hongsushi --branch migration-preview
BACKUP_TEST_ORIGIN=https://migration-preview.hongsushi.pages.dev node tests/browser.cjs
# After preview validation, publish the same artifact:
npx --yes wrangler@4.171.0 pages deploy .site --project-name hongsushi --branch main
BACKUP_TEST_ORIGIN=https://hongsushi.pages.dev node tests/browser.cjs
```

The existing GitHub Action still maintains the GitHub fallback. Pages deployment
is currently explicit, using the sequence above; a GitHub push alone does not
update the Direct Upload project. Automated Pages publishing should use a
dedicated Pages-only secret, not the host's broader Cloudflare administration
token. Do not modify or trigger the independent uptime email workflow.

The original Weebly CDN styles and scripts remain. The map now uses a direct
Google embed with a persistent address/directions link outside the iframe. The original Weebly customer-account bootstrap also requests a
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
# Test real hosted files instead of local fixtures:
BACKUP_TEST_ORIGIN=https://migration-preview.hongsushi.pages.dev node tests/browser.cjs
```

Verify the familiar home/menu/contact appearance, uncropped original menu images,
mobile and keyboard navigation, correct phone/SMS targets, healthy ordering and
failed or stale health checks reaching the maintenance page. Native contact links
are intercepted in tests; tests do not send messages, place calls or create orders.
