# Hong Sushi independent contact fallback

This is a small customer contact page on **https://hongsushi.ca**. It helps customers
when the main ordering website cannot be reached. It does not contain a second
menu, copy product photos, accept orders or process payments.

Customers can call **604-298-3111**, text **236-515-5265**, find the restaurant at
6636 Hastings Street, or try the main ordering website again. Text links open the
phone's composer with a suggested template; the customer still sends the message.
The page states that staff confirmation is required and cautions against duplicating
an order or payment. All essential links work without JavaScript. English and
Traditional Chinese are selectable, and buttons provide visible press feedback.

## Sources and publishing

- `src/page.html`, `assets/backup.css`, `assets/backup.js`: page source.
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
to the independent page with no visitor cookies. A failed check never traps the
customer behind a spinner; call, text and retry links remain usable.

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
the live contact JSON, both phone numbers and the independent page. Browser tests
cover iPhone/Android emulation, desktop, narrow layouts, both languages, an offline
origin, stale/invalid health results, recovery and JavaScript-disabled links. They
do not claim physical SMS delivery or a real store-wide power/network outage.

If the new edge handler causes a regression, remove **only** the two route IDs
recorded as newly created in its private deployment journal. This restores the
previous routing while leaving GitHub contact pages available. To revert the page,
revert its reviewed source commit and rerun only `backup-pages.yml`; do not trigger
the legacy mail workflow. Keep GitHub Pages' custom domain `hongsushi.ca` and HTTPS.
