<!--
File Name: RELEASE-VALIDATION.md
Author: Jason Lamb (with help from ChatGPT)
Description: Workout Tracker v2.6.0 release gates, evidence and safe operator acceptance.
Revision: 1.0.0
Created Date: 2026-12-18
Modified Date: 2026-12-18
Changelog: 1.0.0 - Separate repeatable release regressions from actual deployment and physical-device acceptance.
-->
# Workout Tracker v2.6.0 release validation

This is the release gate (milestone G), not a claim that the application is deployed. See the [canonical roadmap](IMPLEMENTATION-PLAN.md) and [changelog](CHANGELOG.md). PRs #240, #241, and #242 are merged in order with fresh passing checks on each current head; remaining work is deployment and device acceptance. Do not enable the public demo or configure real paid AI before privacy and hosting gates have passed.

## Automated acceptance matrix

The last feature-complete [Workout Tracker validation run](https://github.com/jasrasr/website/actions/runs/50317509429) passed on PR #241. It uses synthetic data and provider responses only. Release validation adds independent actual HTTP and Apache regressions in disposable directories; [First G validation run 50318817867](https://github.com/jasrasr/website/actions/runs/50318817867) passed both real central-auth HTTP and isolated Apache canary tests; [Final functional run 50319427371](https://github.com/jasrasr/website/actions/runs/50319427371) also passed the entire suite, including 320px viewport, 48px AI touch targets, keyboard focus and prior-account transient draft clearing. Copilot review was unavailable due to reviewer quota; no independent Copilot approval is claimed.

| Requirement | Automated verification / evidence | Remaining environment check |
| --- | --- | --- |
| A — Membership, original workout preservation and visit count | membership PHP/JS; import/preservation tests; visit tests | Compare private pre/post-deployment membership totals and original history with owner's own account, without exposing them. |
| B — Visits, attachments, corrected dates, duplicate-safe sets, rest timer | visit PHP/JS; live-set idempotency; photo upload/backup; Chromium smoke | Start/pause/reopen and finish a test visit across two real devices; verify time and no extra records. |
| C — Planner and local adaptive coaching | planner PHP and Chromium; feedback, skip, substitution, partial/gap and history tests | Check the local coach and next-plan controls on a phone. |
| D — Dashboard, body measurement units, safe delete/restore, export and import | dashboard PHP/Chromium; import preview/idempotency/recovery; conversions and ZIP tests | Inspect actual display; download own private JSON/ZIP to a private destination. Never replace production history just to test restore. |
| E — Offline queue and demo | real Chromium IndexedDB/cache/reconnect/conflict and account isolation; actual PHP demo two-cookie tests | iOS Safari/home-screen and Android Chrome/PWA physical-device checks; HTTPS, storage denial, explicit demo enablement and reset. |
| F — Optional AI | PHP credential/adapters/access/coach tests; Chromium explicit consent, cost ordering, account switch, 320px viewport, keyboard/touch targets, and clearing old account parser drafts; real central auth HTTP test added in G | Confirm PHP Sodium, HTTPS, master configuration; optionally use one synthetic provider test only after owner explicitly selects a key/model and approves any charges. |
| G — Hosting and security | actual loopback PHP central account auth; Apache .htaccess canary tests added in G | Hostinger/LiteSpeed behavior is not established by Apache CI; verify actual deployed config, webhook behavior, HTTPS, denied files, device behavior, rollback readiness. |

## Repeatable automated release tests

Run from a clean **test checkout only**, never a production directory. CI runs the existing suite, then:

```sh
node workout-tracker/tests/release-auth-http.cjs
node workout-tracker/tests/release-host-smoke.cjs
```

The auth test copies only checked-in source into an isolated temporary directory, creates synthetic central identities, randomized credentials and a temporary PHP server with a trusted HTTPS flag simulated by its fixture router. It disables cURL invocation; there is no paid network traffic, production account, configuration write or real TLS claim. It verifies viewer/member/project-admin/central-super-admin role enforcement, CSRF and account scope, shared approval/revocation, rejection of forwarded HTTPS spoofing, plaintext key exclusion, cross-account isolation, local parser and portable exports. The Apache test serves harmless public and private canaries only on loopback, using the tracked Workout Tracker .htaccess files; it verifies the server returns 403 for private runtime data, credential/approval files, photos and local config variants while returning 200 for a public control. Temporary fixture files are removed.

## Hosting acceptance — pending explicit integration and deployment

Record the merge SHA, deployed version, time and tester. Do not store private paths, credentials, real workout content or personal measurements in GitHub.

### Before deployment

- [ ] Ensure the final release head has passed all CI and the merge order is intact.
- [ ] Confirm web root/project route and shared user-management authorization are correct, not a standalone login.
- [ ] Securely back up the existing ignored `workout-tracker/storage/` and private configuration including keys, lock files, photos, import recovery, approval/usage and quota sidecars. Store the backup outside public webroot. Keep any AI master key separate in secure operator-managed storage; portable exports intentionally omit AI credentials.
- [ ] Verify the deployment webhook does not delete ignored runtime files (no destructive cleaning or syncing over storage). Test the backup restore on a disposable copy, not production.
- [ ] Confirm PHP supports required JSON/ZIP, cURL and Sodium functionality before enabling AI. No real API key is required to release local features; existing server-wide keys remain disabled unless explicitly opted in and approved.

### After deployment

- [ ] Anonymous request to the workout page redirects to the correct central login; anonymous API request is denied. HTTPS and cache-control are correct. Verify displayed project revision matches the deployed commit.
- [ ] On Hostinger, use **harmless temporary fixtures**, created by the operator with non-secret contents, to verify HTTP 403/404 for config.local variants and files under storage (including photos and AI sidecars). Never retrieve or publish actual secrets or test with an existing private file. Remove fixtures after validation; ensure publicly intended shell/icon files load.
- [ ] Compare pre/post record counts and sample prior dates, notes, weights, photos and visit membership totals privately. Ensure no data migrated destructively.
- [ ] Check local workout parser, review, manual save on a dedicated test account, and reversible edit/delete/restore. Check membership/visits/planner/dashboard.
- [ ] Export private test JSON and ZIP; compare records and validate against a disposable restore fixture. Local/portable backup must exclude AI credentials and approval data.
- [ ] Test AI disabled/no-master behavior and user access on an authenticated test account. Confirm no automatic call. Optional paid connection test only with explicit operator authorization; never log or commit key material. Verify shared-key revoke before subsequent paid use.
- [ ] Only after privacy and HTTPS verification, explicitly opt in to the isolated synthetic demo when desired. Check two independent demo sessions and reset, expired cookies, no user-management navigation, no access to real data/paid AI.

### Physical-device and accessibility acceptance

- [ ] iPhone Safari: portrait and landscape; readable date/graph labels, no horizontal overflow; key controls usable with touch, form labels, status text and focus order.
- [ ] Android Chrome: same layout/interaction checks; optional add-to-home-screen installation, icon and orientation.
- [ ] Start a test visit online, save a strength/timed exercise, background/lock and reopen; timer is server-derived.
- [ ] Enable offline only on a trusted device, load minimal context, switch to airplane mode, reopen the installed/web shell, queue strength and timed records, reconnect and confirm exact same-account replay. Verify different account cannot read pending details; conflict preserves the queue and recovery download.
- [ ] Disable offline and/or log out; verify neutral offline access, account isolation and pending-data warning. Do not clear an outstanding queue until confirmed saved or privately recovered.
- [ ] Test a completed visit on another device, local coach next-workout behavior, appearance of progress/recap and clear status messages including AI opt-in and failures.

## Release decision and rollback

Do not mark G complete until the actual hosting and physical-device evidence is recorded. Automated green checks establish regression coverage only, not live deployment. If an environment check fails: stop public demo enablement or paid AI, preserve current ignored runtime data and all pending queues, record the failing gate, and roll back code to the previous known-good commit only with operator approval. Restore data only from a verified private backup into a disposable test environment first; do not overwrite newer production records. Existing local workout functionality should remain usable with AI disabled.

| Gate | Status |
| --- | --- |
| A–F feature automated validation | Passed (see linked CI) |
| G release HTTP / Apache and accessibility/draft CI | Passed (runs 50318817867, 50319427371) |
| E/F merge and G integration | Merged in order (#240 → #241 → #242) |
| Hosted environment and private preservation | Not verified |
| Physical iOS/Android | Not verified |
| Real provider setup (optional) | Not performed |
| Production release | Not declared |
