# Bing verification and explicit IndexNow notifications

The homepage retains Bing's `msvalidate.01` ownership tag. The homepage generator reads and preserves its existing head; the generation regressions and IndexNow test protect the tag.

The root text file named by `KEY_FILE` in `scripts/indexnow-content.mjs` is this site's public IndexNow host-verification key. It is deliberately published and is not an account credential, API token, OAuth grant, or payment secret. Do not reuse another site's key.

## Current selection

`docs/indexnow/2026-12-18h-revenue-cta-changes.json` is the plan for the revenue CTA update (CTA measurement, mobile sticky CTA on build pages, purchase guide, diagnosis-matched paid article, revisit box): 67 canonical pages changed from `8f7dd727` to `f88ab921`. Submission happens after the production deployment of the merge commit is verified, reusing the receipts in `~/workspace/poe2-indexnow-state/receipts.json`.

`docs/indexnow/2026-12-16r-storm-wave-invoker-changes.json` is the consolidated plan for the storm-wave-invoker update (40 builds): the unsent 2026-12-15q plan (154 URLs), the 2026-12-16a note-links plan (9 URLs) and the pages changed by the 40-build commit, deduplicated to 158 URLs from `bdfda293` to the content commit (3 changed pages outside the sitemap — `/community/`, `/en/community/`, `/search/` — are excluded). The q and 2026-12-16a plans are superseded by this plan and must not be sent separately. Submission happens after the production deployment of the merge commit is verified, reusing the receipts in `~/workspace/poe2-indexnow-state/receipts.json`.
`docs/indexnow/2026-12-16a-note-links-9builds-changes.json` is the plan for the note paid-article funnel update for the 9 new builds: 9 canonical build pages changed from `34f7cf06` to `879b25a4`. Submission happens after the production deployment of the merge commit is verified, reusing the receipts in `~/workspace/poe2-indexnow-state/receipts.json`. The earlier 2026-12-15q consolidated plan remains unsent and must not be sent separately from its own instructions.

`docs/indexnow/2026-12-15q-ascendancy-leftover-changes.json` is the consolidated plan for the ascendancy-builds and leftover-fix update (39 builds): the union of the unsent 2026-12-15n (36 URLs), 2026-12-15o (10 URLs) and 2026-12-15p (32 URLs) plans plus the pages changed by the 39-build commit, deduplicated to 154 URLs from `bdfda293` to the content commit. The n/o/p plans are superseded by this plan and must not be sent separately. Submission happens after the production deployment of the merge commit is verified, reusing the receipts in `~/workspace/poe2-indexnow-state/receipts.json`.

`docs/indexnow/2026-12-15l-consolidated-changes.json` is the consolidated submission sent on 2026-12-15: the union of the 42 unsent plans from 2026-12-12 to 2026-12-15j (259 URLs) plus the 2026-12-15k audit-fix plan (66 URLs), deduplicated to 260 URLs, minus 2 URLs whose editorial hash is unchanged from the base commit (`/gear-check/` and `/issues/`), for 258 URLs from `3f33e049` to `610d3644`. It was verified against the deployed commit `610d3644` (deployment run 49487017303) and submitted once to `https://api.indexnow.org/indexnow`, which returned HTTP 200 (`accepted`; indexing is not confirmed by this). Receipts are kept outside the published site in `~/workspace/poe2-indexnow-state/receipts.json` and must be reused for future submissions. The 42 earlier plans and the 2026-12-15k plan are superseded by this consolidated submission and must not be sent separately.

`docs/indexnow/2026-12-12-1-0-changes.json` is the current reviewed plan: 243 canonical pages changed from `e7abfc3e` to `11f7002` for the PoE2 1.0 release (confirmed start time of 2026-12-12 04:00 JST, 26 build pages with 1.0 unconfirmed notices, 1.0 hub link box and content updates, and the new launch-checklist article). It has not been sent.

`docs/indexnow/2026-11-15-site-usability-changes.json` is the current reviewed plan: the Japanese and English simulator chooser content changed from `55bd9a0e` to `3fcbf0f4`. Shared search and reading shortcuts sit outside article content, so they do not create editorial hash changes on the other pages. No IndexNow submission has been sent for this update.

`docs/indexnow/2026-11-12-decision-changes.json` is the newest reviewed plan: 8 canonical pages changed from `5b29dffb` to `d1aa60d4` (candidate comparisons, mobile summary, input differences, comparison URLs and two reproducible equipment articles). It has not been sent. The generated endgame item article also synchronizes one citation number with its unchanged source data.

`docs/indexnow/2026-11-11-tools-changes.json` is the newest reviewed plan: the homepage and simulator changed from `da95e8d0` to `68a56e4f` (resume navigation, edit history, manual budget comparisons, PNG cards and calculation breakdowns). It has not been sent. The following information-page menu additions do not change the editorial hashes.

`docs/indexnow/2026-11-11-changes.json` is the current reviewed plan: 48 canonical pages changed from `da296173` to `77a8101b` (patch review, simulator workspace and sourced boss-equipment links). It has not been sent. Source content is checked against these commits; the accompanying documentation-only commit does not change the reviewed page content.

`docs/indexnow/2026-10-13-changes.json` contains exactly 16 canonical HTML pages changed from `0fc117efc3b214ba5a15cca190dd184e0a3def3e` to `7fd942c80bcbbe29565cf9a88467e56de549ce82`. It includes the homepage, purpose comparison, gear diagnosis, unique-gear guide, and 12 build details. The other 89 sitemap URLs were not selected. The hashes cover meaningful rendered content, title, description and links; verification-only tags do not create content updates.

`docs/indexnow/2026-11-09-changes.json` was an earlier plan: 146 canonical pages changed from `15c63e1` to `86fbd0c` (adds the simulator, the Xesht and Mageblood acquisition guides and others; the rest updated). It has not been sent. Before it, `docs/indexnow/2026-11-06-changes.json` 141 canonical pages changed from `cd3a829` to `15c63e1` (20 added, including the new guides, equipment pages, the ExileCon page and /site-map/; the rest updated). It has not been sent. The previous plan, `docs/indexnow/2026-10-16-changes.json`, covered the homepage (new build list), `/best-builds/` and `/what-is-poe2/` (titles and descriptions). `npm run test:indexnow` checks the current pages against the newest plan, so a later content change to one of its pages needs a new plan.

## Review and send

Requires Node 22+ and repository dev dependencies. No scheduled workflow or automatic submission is installed.

1. After future substantive edits, make a newline-separated, explicit list of affected canonical production URLs. Only this site's HTTPS paths without query strings/fragments are accepted.
2. Create a plan from Git commits, then review its diff and URL list:

   `node scripts/indexnow-plan.mjs BASE_COMMIT CONTENT_COMMIT urls.txt changes.json`

3. Dry-run makes no network request:

   `npm run indexnow -- --urls changes.json --dry-run`

4. Wait for the exact production commit to finish the standard GitHub Pages deployment, then perform read-only checks:

   `npm run indexnow -- --urls changes.json --commit DEPLOYED_COMMIT --verify`

5. Only when submission is authorized, send with the same persistent receipt directory every time:

   `npm run indexnow -- --urls changes.json --commit DEPLOYED_COMMIT --send --state-dir /persistent/path/poe2-indexnow`

Verification fails closed unless the main branch equals the chosen commit, the latest standard Pages deployment for that commit succeeded, the public key matches, robots.txt allows crawlers, each URL is in the live sitemap, and each URL is a direct HTTP 200 HTML response with a self-canonical, no noindex directive, and reviewed content hash. The entire production check repeats immediately before each attempt, including after a 429. The source content commit can differ from the deployment commit when the latter only adds submission tooling or verification tags.

## Receipts and retries

Keep `receipts.json` outside the published site, on persistent storage, and back it up with the reviewed plan and submission output. Reuse it across future invocations and executors; a new empty directory loses duplicate protection. `.indexnow/` is ignored if it is used locally. A lock prevents concurrent senders.

The script writes and fsyncs an `in_flight` record, then syncs its directory, before its batch POST to `https://api.indexnow.org/indexnow`. It records HTTP 200 as `accepted` and 202 as `key_validation_pending`; neither proves indexing or ranking. Both block automatic resubmission of the same content. Participating engines share IndexNow submissions, so do not also submit the batch separately to Bing.

Only an explicit HTTP 429 can retry automatically, respecting Retry-After, with at most three attempts. Long waits require a later invocation with the same receipts. Lost responses and server errors are `uncertain` and are never automatically resent. Preserve `in_flight` or `uncertain` records and investigate before any manual resubmission; do not delete them to make the script run. Other rejection responses also stop automatic submission.

Tests: `npm run test:indexnow` and `npm test`.

Protocol reference: https://www.indexnow.org/documentation
