# Hong Sushi introduction and ordering fallback

The home page on **https://hongsushi.ca** gives a short introduction to the
restaurant, an online menu/ordering link, and contact details. It stays a normal
home page even when the ordering website is down. There is no duplicated menu,
product photo collection, order form or payment handling.

Following the ordering link opens `checkstatus.html`: a fresh healthy result
continues to the main menu; an unavailable, invalid or unreachable result opens
the separate `maintenance.html` error page. That page clearly says online
ordering is temporarily unavailable, with call, text, retry and back-home links.
It remains readable until the customer chooses to retry. Legacy `menu.html` uses
the same ordering check; `contact.html` retains the introduction/contact page.

Customers can call **604-298-3111**, text **236-515-5265**, find the restaurant at
6636 Hastings Street, or try the main ordering website again. Text links open the
phone's composer with a suggested template; the customer still sends the message.
Phone and text orders require staff confirmation. The outage page also cautions
against duplicating an existing order or payment. Contact links and the ordering
check page’s direct continue link work without JavaScript. English and
Traditional Chinese are selectable, and buttons provide visible press feedback.

## Sources and publishing

- `src/page.html` is the shared shell; `src/home.html`, `src/maintenance.html` and
  `src/checkstatus.html` define the separate views. `assets/backup.css` and
  `assets/backup.js` are shared, with content hashes in asset URLs to avoid mixing
  a newly published page with an old cached script.
- `data/contact.json`: a small public contact card, not a database backup.
- `scripts/sync_backup.py`: reads only the contact-card endpoint on
  `https://www.hong-sushi.com/api/storefront-backup.json`. The endpoint uses the
  website backend's published contact settings. Invalid, cross-tenant, unexpectedly
  expanded or unavailable responses do not overwrite the last good card.
- `scripts/build.mjs`: builds `.site/`. Only the five HTML entry paths, CSS, JS,
  favicon, contact JSON and CNAME are included. Legacy export assets in this
  repository are not included in the deployed artifact.
- Root HTML copies are generated using `node scripts/build.mjs --root-copy` to
  keep the initial branch-based deployment usable during migration.
- `.github/workflows/backup-pages.yml`: builds and publishes on source changes and
  approximately every five minutes. GitHub scheduling may be delayed; the last
  good contact card continues working independently. No repository secrets are
  needed, and the workflow sends no email, SMS or other customer messages.

The old `server_status.txt` and `Check Server Status` email workflow are historical
and remain unchanged. They are not consulted by these pages and are not manually
triggered by this deployment. Existing independent mail alerts are outside this
change; do not replay or expand them without the owner's specific approval.

## Live health and main-domain fallback

`edge/worker.mjs` is deployed to **hong-sushi.com/** and **www.hong-sushi.com/** only.
It uses the existing tenant `/healthz` endpoint (application + database), not the
retired store-machine IP. `/__backup/health` supplies a fresh public health result
to the ordering link’s check page with no visitor cookies. Checks run only when
a customer follows an ordering link, not on the introduction or error page. A
failed check opens the error page within 4.5 seconds; contact links remain usable.

For ordinary HTML GET navigations, origin failures or a 6.5-second origin timeout
produce a temporary, uncacheable redirect to the independent contact page.
Orders, payments, callbacks, APIs, account pages, login, carts, checkout and
non-GET requests are not redirected or retried. Intentional 4xx responses are
preserved. No request query, customer data or cookie is forwarded to GitHub.

`https://www.hong-sushi.com/__backup/preview` exercises the deployed fallback route
without taking down the origin or creating any transaction. `checkstatus.html`
retains the old entry link's automatic redirect only after a fresh healthy check.

Cloudflare deployment uses `scripts/deploy_edge.py`. It reads credentials from
`CF_BACKUP_API_TOKEN` and `CF_BACKUP_ZONE_ID` (with optional `CF_BACKUP_WORKER_TOKEN`
for separately scoped account-level script access), verifies the exact zone and refuses
to overwrite existing routes. Supply an absolute `--journal` path in a private
directory outside the repository; `--apply` uploads and attaches the worker.
No DNS, payment, email, account billing or other tenant routes are changed.

## Verification and recovery

```sh
python3 -m unittest discover -s tests -p 'test_*.py'
node --test tests/worker.test.mjs
python3 scripts/sync_backup.py --strict
node scripts/build.mjs --root-copy
# With Playwright installed; native phone/SMS navigation is intercepted:
node tests/browser.cjs
```

Deploy checks must verify both domain routes, main-site health, the preview redirect,
the live contact JSON, both phone numbers, the introduction and the separate
error page. Browser tests cover iPhone/Android emulation, desktop, narrow layouts,
both languages, normal ordering, outage routing, retries, back-home navigation,
offline/slow origins, stale/invalid health and JavaScript-disabled links. They
do not claim physical SMS delivery or a real store-wide power/network outage.

If the new edge handler causes a regression, remove **only** the two route IDs
recorded as newly created in its private deployment journal. This restores the
previous routing while leaving GitHub contact pages available. To revert the page,
revert its reviewed source commit and rerun only `backup-pages.yml`; do not trigger
the legacy mail workflow. Keep GitHub Pages' custom domain `hongsushi.ca` and HTTPS.
