<!--
File Name: CHANGELOG.md
Author: Jason Lamb (with help from ChatGPT)
Description: Cumulative release history for private Workout Tracker.
Revision: 2.8.0
Created Date: 2026-10-21
Modified Date: 2026-12-31
Changelog: 2.6.0 - Optional provider AI authorization. 2.5.0 - Offline queue and shell; isolated synthetic demo. 2.4.0 - Dashboard layout, recap, body measurement and CSV preview. 2.3.0 - Add private rotation and adaptive coach. 2.2.0 - Persistent gym visit lifecycle. 2.1.0 - Private membership cost and visit foundation. 2.0.0 - Record all-exercise duration graph and accurate overall minutes totals. 1.9.0 - Document date-axis density and unclipped mobile plot markers. 1.8.0 - Document v1.8.1 AI request quotas and private configuration filename denial. 1.7.0 - Record v1.8.0 precise duration and dual-session/cumulative charts. 1.6.0 - Record v1.7.0 photo attachments, account links, and remembered login. 1.5.0 - Record v1.6.0 attendance dates, weekend-excluded percentages, and streaks. 1.4.1 - Document optional heart-rate BPM field and local parser in v1.5.1. 1.4.0 - Document v1.5.0 authenticated photos, workout details and ZIP backups. 1.3.0 - Document v1.4.0 calories, custom numeric metrics and per-set strength logging. 1.2.2 - Document workout-specific fields and iPhone-safe date/time layout in v1.3.2. 1.2.1 - Document v1.3.1 Edit button DOMException repair and regression. 1.2.0 - Document v1.3.0 non-destructive edits, tags, incline and regression coverage. 1.1.0 - Document v1.2.0 AI fallback, prepared screenshots and secrets convention. 1.0.0 - Initial release history including v1.0.0 and v1.1.0.
-->
# Workout Tracker changelog

## v2.8.0 — 2026-12-31
- Add rowing distance in meters and speed in meters/minute to online entry, local parsing, history and charts, independent of general US/metric preference. Retain canonical miles and mph and original source units.
- Correct the visible application revision and refresh changed script URLs.
- Physical-device and offline rowing validation remain pending.

## v2.7.2 — 2026-12-21 (navigation persistence patch)
- Preserve the selected mobile navigation section in local storage and restore it after refresh.
- Safely fall back to Activity when the stored section is missing or invalid.
- No workout, membership, or account data is changed.

## v2.7.1 — 2026-12-21 (mobile section visibility patch)
- Restore the selected History and Membership panels after the mobile section reorganization by clearing hidden state from the active panel and its ancestor containers.
- Preserve the existing per-account API/data wiring; this is a presentation-layer patch and does not migrate, delete, or rewrite workout or membership data.
- Validation: merged PR #262 behavior retained; release revision and documentation updated for the focused 2.7.1 patch.

See the [implementation plan](IMPLEMENTATION-PLAN.md) for the canonical A–G milestone roadmap and acceptance gates. Merge status records repository integration, not confirmed production deployment. Earlier proposed headings are historical development checkpoints consolidated in their respective merged PRs.

## v2.6.0 — 2026-12-18 (PR #241 merged; milestone F implemented)
- Add a private per-account Sodium XChaCha20-Poly1305 credential vault, random nonce and account/provider-bound authenticated data, masked public status, optimistic revisions and separate explicit personal/shared preference; key save does not enable AI. Server-only master; never commit real keys.
- Add bounded fixed-origin OpenAI, Anthropic and Gemini request/response adapters, header-only authentication, discovery filtering/pagination and normalized text/token usage. No automatic fallback or provider calls in synthetic regression tests.
- Integrate HTTPS/account-scoped, CSRF-protected AI settings; explicit personal key discovery/model selection/test/disable, individual shared approval/revocation by a central super admin, independent shared global request limit, bounded metadata-only audit. Old server-wide keys no longer authorize AI by themselves. All paid parser aliases enforce exact provider/model/revision and consent; local tools are unchanged.
- Add manual aggregate-only 84-day workout coaching preview, explicit exact-summary confirmation, no raw notes/identity/photos/body measurements/membership, no plan or history writes; show informational feedback in plain text.
- Add dated illustrative standard token-price tiers/ranking for known exact model IDs; unknown prices last, no automatic selection.
- GitHub validation run 84 (#50312836544) passed the foundation suite; run #50316466874 passed the authorization integration. Full [validation run #50317509429](https://github.com/jasrasr/website/actions/runs/50317509429) passed the new coach, privacy, pricing and mobile Chromium tests plus all existing suites. Copilot review unavailable (quota); actual providers/Hostinger/physical phones not verified.

- Milestone G release-gate work: add isolated real central-auth HTTP and Apache denial canary checks and [operator acceptance matrix](RELEASE-VALIDATION.md); [First G CI run #50318817867](https://github.com/jasrasr/website/actions/runs/50318817867) passed actual central identity and Apache tests; deployment/physical devices unverified. [Final functional run #50319427371](https://github.com/jasrasr/website/actions/runs/50319427371) passed the full regression suite, including narrow-phone accessibility and account-switch privacy. Add targeted 48px AI controls, visible keyboard focus and clear unsaved quick-entry/review/edit drafts when authenticated account changes; ignore stale parser results from the prior account. Persisted offline queues are unchanged.

## v2.5.0 — 2026-12-18 (PR #240; milestone E implemented)
- Upgrade existing pending receipt storage to a bounded account-scoped FIFO queue with backward-compatible read of the earlier single pending receipt.
- Explicitly queue additional completed sets behind a failed/unconfirmed request, show pending count, preserve exact immutable payloads, retry in order and stop on a rejection. No delayed rest auto-start for explicitly queued sets.
- Opt-in 24-hour minimal offline visit context, neutral static-only service worker/app shell, strength entry from an offline reopened tab, reconnect to the same account for FIFO sync. Never cache authenticated pages, API responses or photos.
- Offline timed exercise logging (cardio, walking, stretching etc.) with precise duration, original measurement units, explicit visit association and idempotent server receipt. Display next pending workout details for conflict review.
- Mixed strength/timed airplane-mode reopen, same-account reconnect and account isolation passed GitHub validation run 77 (#50307519552).
- Add a six-month reusable synthetic JSON seed (70 visits, 266 exercises, 70 plan outcomes, 14 measurements; $30 monthly membership), independent randomized demo cookie/data directories, reset/logout, expiry, capped allocation/storage and API request limits, and allowlist denying AI, photo upload, offline and restore. Public route is host-opt-in and remains disabled until isolation/hosting gates pass.
- Demo fixture/schema and actual two-cookie PHP HTTP isolation, CSRF, reset/logout, restricted endpoints and real-route separation passed GitHub validation run 78 (#50309282337). Demo live-set retries stay in the current tab instead of persistent IndexedDB.
- Add complete FIFO conflict review, original visit date and time/offset, original units, current versus pending set correction comparison, and a private read-only recovery reference download. No automatic reattachment or overwrite; pending operations remain intact. Full conflict/download/exact retry browser regression passed GitHub run 81 (#50310192133).
- Add purpose-specific standard/maskable PWA icons and Apple touch icon; verify manifest and image dimensions in Chromium. Full validation run 82 (#50310849718) and Project Index passed.
- Physical-device/PWA install and hosting checks belong to G. No production deployment.

## v2.4.0 — 2026-12-18 (PR #239 merged; milestone D implemented)
- PR #239 merged into main via regular merge commit `0b2ca9866b2859febebe6fd8292255eb981ec254`; deployment verification remains under G.
- Private reorder/show/hide/reset dashboard settings; visit and quick entry fixed; active plan remains accessible.
- Rolling weekly recap, comparable exercise records and quiet achievements; current and previous membership lifetime cost.
- Optional private birth date/height, body measurement history, original US/metric inputs, neutral weight/adult BMI trends and audited corrections/recoverable measurement delete/restore.
- Read-only authenticated exercise CSV with formula-neutralized text and structured measurement columns; private dashboard sidecar included in ZIP.
- Recoverable exercise deletion/restore, including audit and photo/receipt retention; active visit protection, recalculation and independent explicit visit identity.
- Exercise-wide US/metric preference for manual/quick entry, edit, live sets, trends and planner display. Preserve canonical values and original metric units on new measurements; validate metadata; CSV retains source-unit JSON. Explicit metric parser uses exact conversion.
- Versioned private JSON export/restore across five components; strict schema and stable-ID duplicate/conflict preview, explicitly confirmed merge/replace, account-scoped stale-preview checks, before-image recovery JSON and durable multi-file rollback journal. JSON keeps existing photo references but does not embed photos.
- GitHub validation [run 73](https://github.com/jasrasr/website/actions/runs/50305040187) passed PHP, Node and all three synthetic mobile Chromium scenarios (including import, metric display and recovery). Pending review/merge and physical-device/hosting acceptance. Not a production release.

## v2.3.0 — 2026-12-18 (PR #238 merged into main)
- Conservative starter routines, persistent endless rotation, push/skip/out-of-order selection, per-visit duration/intensity, 28-day agenda with recovery and availability.
- Separate active planned targets and actual exercise records, movement alternatives, added exercises, optional effort/reasons, partial carry or advance, immutable historical snapshots.
- Local adaptive targets use corrected comparable measurements, maintain/hold/reduce rules, modest bounded reps/time progression, discomfort caution and explanations; no external AI requests.
- Private revision-checked planner sidecar, account-scoped writes and ZIP backup coverage; PHP and mobile browser validation. No automatic deployment.

## v2.2.4 — 2026-12-18 (PR #237 merged into main)
- Inline revision-checked set correction with audit and exact-operation replay; server-backed exercise rest defaults and skip rest.
- Account-scoped IndexedDB recovery for one pending set log or correction across reopen/reconnect, including account guards and compare-and-set receipt semantics.
- Manual/backdated finished visits, paused timer correction, revision-checked explicit atomic exercise reassignment and audited latest-move undo.
- Grouped visit history with location filter and individual-exercise view, explicit server refresh and idle-screen foreground refresh.
- Expanded PHP/Node and synthetic real-browser regression coverage. Full offline shell/multiple-operation queue and production-device validation remain later gates.

## v2.2.3 — 2026-12-18 (proposed)
- Select any recorded finished live visit to correct start/end timestamps, elapsed time and gym/home classification; changes are revision-checked and can undo the latest correction.
- Preserve the original attached exercise dates, measurements, photos and IDs. Corrected visit date and location drive membership attribution.
- Explicitly attach a newly saved exercise batch to a finished visit using its current revision, even while another visit is open. No implicit reassignment of existing historical records.
- Choose a 15–480 minute inactivity cutoff when starting or resuming; persist the choice with the visit. Older visits retain the two-hour default. The next visit defaults to the last saved setting.

## v2.2.2 — 2026-12-18 (proposed)
- Log each completed strength set directly during an open visit; same exercise groups ordered sets and keeps existing manual entries untouched.
- Retry a failed or unconfirmed request using its original operation ID and payload. A confirmed replay never adds another set, even after the visit finishes or the set was corrected.
- Update the inactivity guard from the most recent saved set; optionally restart the silent rest countdown only after server confirmation.
- Saved strength entries use the existing detail, chart, edit and private backup paths. Pending retries remain in the current tab's memory; offline persistence, editing each set inline and per-exercise rest defaults are still pending.

## v2.2.1 — 2026-12-17 (proposed)
- Add a silent, independent rest countdown during live visits, with large start/pause/resume/reset and +15 second controls.
- Recover same-tab rest timer state after phone lock/reload using timestamps and session storage; no automatic set-trigger or cross-device countdown yet.

## v2.2.0 — 2026-12-17 (proposed)
- Start, pause, resume and finish a server-backed gym/home visit with an elapsed timer, independent of exercise durations.
- Add multiple exercise batches to one visit, distinguish separate same-day visits, count even a visit without exercises, and prevent stale-device lifecycle writes.
- Stop an unattended timer at its latest recorded activity after two hours; support audited duration correction for the latest finished visit.
- Include the membership and visit JSON documents in private backup ZIPs.
- Per-set autosave, rest timer, extended past-visit editing and planner are pending; phone and production checks remain required.

## v2.1.0 — 2026-12-17 (proposed foundation)

- Replace hardcoded attendance cost cards with private membership settings, assumed recurring charges, actual-debit corrections, lifetime/cycle visit averages and payment history.
- Distinguish newly saved visit batches and optional home workouts; support explicit legacy date grouping without migration.
- Add synthetic calculation and optimistic-lock storage regressions; preserve existing exercise/photo data.
- Active visit management, full planner, adaptive coach, expanded backups and demo are later milestones of the implementation plan. Production deployment not verified.

## v2.0.0 — 2026-11-17

- Add a separate **Workout minutes — all exercises** graph, independent of exercise and tracking-tag filters. Show each timed workout's minutes alongside accumulated minutes and equivalent total hours.
- Include treadmill, cycling, strength, yoga and any other exercise with recorded duration. Each saved timed record counts as one workout, including multiple exercise entries on the same date; skip records with no duration instead of inventing zero minutes.
- Preserve precise MM:SS, original fractional-minute values, and historical edit records. Keep original per-exercise graphs unchanged; global chart has its own Each workout / Running total / Both selector.
- Reuse Retina-aware, mobile-responsive date axes, skip duplicate X-axis labels on the same date, and update top-level minutes summary to include saved seconds accurately.
- Add synthetic mixed-exercise aggregation, zero-data, same-day ordering and mobile plot regression tests; no migration, backend storage writes, or deletions.

## v1.9.0 — 2026-11-14

- Display several real workout date ticks along the X-axis when space allows instead of showing only the first and last dates. Keep full first/last dates in a readable caption, skip duplicate dates, and avoid overlapping labels on dense histories.
- Size and draw the canvas at the phone's actual width with pixel-ratio scaling, so text remains readable on iPhone rather than being shrunk from a fixed 650px drawing.
- Move the first/last data markers away from the Y-axis/plot edges, strengthen the Y-axis, and allow headroom above the highest point.
- Recalculate layout after screen rotation while retaining existing exercise and graph mode. Do not change saved workouts, calculated per-session values, cumulative totals, or history dates.
- Add synthetic 320px mobile chart regression tests to the existing GitHub Actions validation.

## v1.8.1 — 2026-11-01

- Add atomic per-account paid AI request-count quotas (5/minute, 50/day) shared by both AI routes, HTTP 429 with Retry-After, and non-demo central Super Admin / explicit stable ID exemptions.
- When private optional quota configuration is invalid, disable paid AI without interrupting normal workout history, free parsing, edits or saves.
- Deny HTTP access to private config, editor files and plaintext backup variants, including mixed-case names, when Apache/LiteSpeed honors .htaccess.
- Retain all current workout fields, photos, user data and versioned history; persist only quota timestamp counters in ignored private storage. Add concurrency and config-filename tests.

## v1.8.0 — 2026-10-31

- Fix parsing of **33:18 min:sec** as 33 whole minutes and 18 remaining seconds, not 18 minutes. Recognize colon-form and explicit minute/second descriptions without an external AI key.
- Add a separate optional **Seconds (0–59)** input in mobile quick-review, manual entry and historical edit forms; display accurate MM:SS on saved workout cards and details.
- Keep existing duration_minutes records and user-created custom "Seconds" measurements untouched; only new or deliberately edited entries gain duration_seconds. Maintain edit audit/conflict checks and older-client compatibility.
- Add a **Graph view** selector for **Each workout + running total**, **Each workout** or **Running total** for additive measures, including miles, duration, calories, repetition totals and lifted volume. Display a two-series legend and exact cumulative totals.
- Prevent misleading summation of non-additive values such as MPH, incline, BPM and single-set weight. Respect exercise and tracking-tag selections.
- Add isolated PHP and Node.js parsing, storage, chart and phone-layout regression tests to CI. No production data migrations or writes.

## v1.7.0 — 2026-10-27 (Issue #135)

- Allow adding **multiple private pictures to an already-saved workout** from the Edit screen using a mobile file picker (up to 5 files per request, 12 total, max 5 MB each); no older image is replaced.
- Retain legacy single `photo` and add optional append-only `photos` filename list with entry ID ownership, unique names, strict MIME/image validation, and stale-revision rejection.
- Display all saved pictures inside the authenticated Details gallery. Photo links accept only entry ID and zero-based index; private ZIP export includes both legacy and new images.
- Provide a responsive User Management link and CSRF-protected **Sign out** action through the existing shared portal.
- Add explicit **Stay signed in for 7 days** checkbox at central login, retaining normal 30-minute idle session by default. Bounded persistent cookie uses HttpOnly, SameSite Strict, secure HTTPS and server-side session expiry; logout still revokes access.
- Add synthetic regression tests for multiple media references and backups and an isolated HTTP login/expiry/logout test. No migration or direct live storage changes.

## v1.6.0 — 2026-10-27

- Add four attendance metrics: 7-day calendar / weekday percentages and overall calendar / weekday percentages, each starting no earlier than the first workout date.
- Count distinct workout dates, not individual exercises. Example on October 27 for dates 21, 22, 27: **3/7 = 42.9%** and **3/5 = 60.0%**.
- Show current and longest streaks for calendar days and weekdays only; weekends do not break weekday streaks, and today is treated as unfinished.
- Mobile-ready two-column cards and a seven-day history strip with completed, missing and weekend statuses. Adapt to very narrow phone screens.
- Keep everything read-only from existing per-user workout dates: no migration, new database table, JSON edits, or data reset.
- Add isolated calendar/DST/weekday regression tests and safe DOM mobile rendering tests.

## v1.5.1 — 2026-10-27

- Add optional, validated `heart_rate_bpm` (1–300 integer BPM) to exercise records without any JSON migration, replacement or legacy backfill.
- Parse explicitly reported heart rate from no-key natural workout descriptions including **heart rate 143 bpm**, **HR 143**, **pulse 143**, or **143 bpm**. Avoid false positives from `1 hr 15 min` and avoid interpreting BPM as treadmill speed.
- Show heart rate in mobile treadmill/cardio manual entry, review, editing, workout history and the private details viewer; other exercises can use **Show other measurements**.
- Chart BPM per exercise, separate from speed/calories. Support explicit optional AI fallback output for BPM, with user review required before saving.
- Keep past record/photo/session data intact and prevent older API clients from clearing heart-rate fields. Add parser, validation, stale-write, and mobile regression checks.

## v1.5.0 — 2026-10-27

- Add a mobile-first **Details** view for each saved workout, including notes, individual lifting sets, custom measurements, totals and edit history. Continue editing through the existing revision-checked **Edit** flow.
- Serve uploaded photos through a **session-authorized, per-user file resolver**. Requests accept workout entry IDs, not filenames or paths, and reject cross-account access, traversal, symlinks and non-image content. Private storage remains denied by Apache/LiteSpeed.
- Add an authenticated, CSRF-protected **Download my workout backup** ZIP action with unchanged original JSON plus only owned referenced photos. Archives are prepared outside the web root and never replace or delete live data.
- Reject incomplete exports when a stored photo is missing. Keep restoration as a separate, explicitly authorized administrator process.
- Add PHP media/backup integrity tests and JavaScript detail-view/mobile regression tests to CI, plus a Hostinger backup and recovery runbook.
- No database migration or change to existing JSON file names, record IDs, edit history, photos or version-1 schema.

## v1.4.0 — 2026-10-27 (Issue #128)

- Optional calories burned (kcal) and arbitrary validated named numeric measurements, each with unit and individual exercise chart.
- Repeatable per-set weight/reps entries for a single strength session; calculate total repetitions, heaviest set and accurate total lifted volume.
- Extract calories and ordered varying set loads from natural-language workout descriptions without an AI key; extend explicit optional AI schema.
- Add thumb-friendly per-set and custom-measurement editors in quick-entry review, manual entry and existing-record editing.
- Protect historical user data: optional fields only, unchanged per-user JSON files and schema envelope, locked revision-checked edits, audit snapshots, backward-compatible older-client updates.
- Add PHP preservation/regression tests, Node editor tests and CI validation. No migration or automatic modifications of stored workouts.

## v1.3.2 — 2026-10-27

- Display only measurements relevant to the named exercise across natural-language review, manual entry and editing saved workouts (e.g. no reps/sets for treadmill; weights/reps/sets for bench press).
- Provide **Show other measurements** for unusual combinations, retaining hidden historical values in the existing form and JSON fields without any storage migration.
- Make mobile fields single-column and ensure date/time inputs cannot overlap adjacent fields on iOS.
- Limit trend measurement choices to relevant exercise fields plus any atypical values already stored.
- Add regression checks for treadmill/strength field visibility, preservation of untouched entry values and date/time layout rules.

## v1.3.1 — 2026-10-27

- Fix tapping **Edit** silently failing because the editor attempted to add an empty CSS class token and stopped with a browser `DOMException`.
- Add a regression test simulating the actual history Edit click and verifying the form opens with existing values, including missing optional fields, without modifying data.
- Bump the JavaScript cache query to `app.js?v=1.3.1`; no storage schema changes or workout-file migrations.

## v1.3.0 — 2026-10-22

- Add an **Edit** control on each saved exercise, **View all entries** for older records, and editable dates, time, notes and measurements.
- Preserve the existing JSON store and other workout records: use stable IDs, an atomic locked edit of one entry, and a revision token to reject stale changes. Keep original `created_at`, `session_id`, photos and unknown metadata.
- Append original values to `edit_history` rather than losing prior entry details. Existing entries require **no migration**.
- Add freeform **tracking tag** labels to new and existing workouts; filter workout history and the exercise chart by tag.
- Track optional treadmill `incline_percent` separately from speed/distance with local parsing and charting; existing workouts keep missing incline until explicitly entered.
- Add isolated JSON preservation tests, parser cases, PHP/JS validation workflow and Apache/LiteSpeed protection for CLI-only tests.

## v1.2.0 — 2026-10-21

- Add explicit, optional **Try AI interpretation instead** action for uncertain or failed local text parsing; requires a private, configured provider and always shows a review before save.
- Standardize secret template as `config.local.example.php`; copy to ignored `config.local.php` on Hostinger by removing only `.example`.
- Track `.placeholder` markers for config instructions, private workout JSON storage and photo directory. Enforce local configuration HTTP denial.
- Prepare six mobile screenshot assets for import; add `screenshots/README.md` with filenames and import instructions. Binary images are not yet committed.
- Update framework-wide development instructions so future hosted projects follow these conventions.

## v1.1.0 — 2026-10-21

- Built-in PHP description parser; no external AI API key required for common workouts.
- Supports multiple exercises in one sentence with a single atomic save and shared session ID.
- Defaults workout date and time to browser local values; understands yesterday, last Monday and numeric dates.
- Replaced the long required form with compact Review workout → Save workout flow, optional per-exercise correction controls and collapsed manual form.
- Separate exercise trends, mobile dashboard, private optional image uploads, and test cases for language extraction.
- Continued shared user-management authorization, CSRF protection, private JSON storage and framework JsonStore.
- Added repository project-index entry.

## v1.0.0 — 2026-10-21

- Initial private workout tracker with per-exercise chart, manual logging, optional external AI extraction and photo storage.
- Merged via PR #122; initial parser required optional configured service and recognized one exercise per extraction.

