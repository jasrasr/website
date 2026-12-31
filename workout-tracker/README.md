<!--
File Name: README.md
Author: Jason Lamb (with help from ChatGPT)
Description: Setup, key-free quick entry, optional AI and screenshot import guidance for Workout Tracker.
Revision: 2.8.0
Created Date: 2026-10-21
Modified Date: 2026-12-31
Changelog: 2.7.2 - Preserve the selected mobile navigation tab across refresh. 2.7.1 - Restore mobile History and Membership panel visibility after section reorganization. 2.6.0 - Explicit account/provider AI settings. 2.5.0 - Ordered offline set queue foundation. 2.4.0 - Dashboard personalization and measurement/CSV preview. 2.3.0 - Workout planner and adaptive local coach. 2.2.0 - Persistent gym visits and backup sidecars. 2.1.0 - Private membership cost and visit foundation. 2.0.0 - Add a clear link to the live Jasr.me Workout Tracker project and document an independent all-workouts minutes and cumulative time graph. 1.9.0 - Document mobile X-axis date ticks and separated Y-axis data markers. 1.8.1 - Document paid AI quotas and private configuration backup protection. 1.8.0 - First-class MM:SS duration and per-workout versus accumulated exercise trends. 1.7.0 - Multiple photo uploads on saved workouts, central logout/navigation and opt-in seven-day login. 1.6.0 - Read-only workout-day attendance and weekday streak dashboard. 1.5.1 - Optional heart rate in BPM, including local parsing, charts and safe edits. 1.5.0 - Authenticated photo/detail view and per-user ZIP backup, preserving live data. 1.4.0 - Flexible exercise measurements, calories and variable weighted sets; safe legacy records. 1.3.2 - Responsive date/time layout and exercise-specific form measurements without losing hidden legacy fields. 1.3.1 - Fix Edit button form opening and add browser-compatible regression test. 1.3.0 - Safely edit saved workouts, add tracking tags and treadmill incline without migrating user data. 1.2.0 - Optional AI retry, exact-name config template and prepared screenshot import. 1.1.0 - Added local language parsing, batch entry, mobile-first review and tests. 1.0.0 - Initial release.
-->
# Workout Tracker

**Rowing (v2.8.0):** Online manual entry, quick review, editing and exercise-specific trends use meters and meters/minute for rowing, regardless of the general unit preference. Example: `Rowing 1500 meters in 10 minutes at 150 m/min`. Existing records retain their canonical miles/mph values; original entered units are preserved. Offline rowing entry is not changed in this release.

**Live project:** [Open Workout Tracker on Jasr.me](https://jasr.me/github/workout-tracker/)

Private PHP workout logger using shared **1-Framework** storage and central **user-management** authentication.

**Project status:** See the [implementation plan](IMPLEMENTATION-PLAN.md#current-implementation-status) for one authoritative milestone roadmap and the [changelog](CHANGELOG.md) for versioned changes. Milestones A–F are merged into main through PR #241. PR #242 added the automated release-validation suite and is merged; production hosting and physical-device acceptance remain pending. See the [release acceptance checklist](RELEASE-VALIDATION.md) for the remaining G checks.

## Optional AI coach — Milestone F implemented (v2.6.0; PR #241)

This release integrates a private credential vault and three provider adapters into authenticated AI settings. Every paid request, including the existing parser, requires explicit personal model selection or individually approved shared access. Local parser and coach remain independent.

Personal keys are saved by authenticated users only, into the ignored HTTP-denied per-account `<hash>.ai-credentials.json` sidecar using framework JsonStore. Sodium XChaCha20-Poly1305 with a fresh nonce binds ciphertext to the authenticated stable account ID and provider. The master is a 32-byte cryptographically random value, Base64-encoded in the server-only environment variable `WORKOUT_AI_MASTER_KEY`; no key is included in the tracked repository or requested in chat. Missing Sodium/master disables encrypted-key storage. The server operator with access to the master can decrypt; this is not zero knowledge. Browser metadata includes only last four characters and validation status/time, not the ciphertext or raw key. Saving/replacing a key does not enable AI; explicit model selection is separate. Removing a key works even if the master is unavailable. Routes enforce credential selection/approval, scope, CSRF and rate limits; the vault remains excluded from portable backups.

The initial fixed-origin request/response adapters cover [OpenAI model discovery and chat completions](https://developers.openai.com/api/reference/resources/models/methods/list), [Anthropic models and Messages API](https://platform.claude.com/docs/en/api/models/list) and [Gemini models and generation](https://aistudio.google.com/api-reference/models/list-models). Credentials are headers only, no arbitrary endpoints or redirects. No provider request starts from loading the page or saving a key. Model discovery filters obvious incompatibilities but is not a billing/access or inference guarantee; test explicitly. Provider results normalize text and available token counts, never forward raw upstream errors. [Validation run 84](https://github.com/jasrasr/website/actions/runs/50312836544) passed synthetic unit tests for encryption/tampering/account binding, revision safety, redaction, fixed origin URLs, discovery pagination/filtering, bounded request descriptors and result parsing, plus the existing full tracker suite; no live provider requests or paid tokens. The new settings allow discovery, selection, a synthetic connection test, disable, and shared-key request/approval/revocation. The legacy parser uses the same authorization and confirms the provider/model before sending the description. Per-account quotas cover all provider attempts, with an independent shared-key global quota (no super-admin exemption). Audit stores bounded attempt and token metadata, not prompts or keys. 

The manual AI workout review generates an aggregate-only preview from up to 84 days of non-deleted records: active workout days, up to 12 exercise names and relative seven-day buckets, duration and distance totals, strength set/repetition totals, heaviest logged load and reps at that load. It excludes raw notes, tags, identity, exact dates, photos, body measurements, heart rate and membership information. Your optional question and exact displayed exercise names are included; avoid sensitive details. Preview is local, and the subsequent send must match the current summary, provider/model and revision. No provider call, data transfer or plan edit occurs when previewing. Answers are plain text and require manual plan edits to adopt suggestions; they are not medical or dietary guidance.

Model discovery sorts known standard text rates by the illustrative charge for 2,000 input and 500 billed output tokens, then unknown prices last; the catalog is intentionally partial, dated December 18, 2026 and does not imply a model is available or suitable. See [OpenAI pricing](https://developers.openai.com/api/docs/pricing), [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing) and [Gemini pricing](https://aistudio.google.com/docs/pricing). Gemini 3.8 Flash rates in the snapshot include the temporary 2026 discount; refresh the dated catalog before relying on estimates. Actual thinking/output tokens, free-tier terms, pricing changes, and provider access vary. No automatic model or provider fallback. GitHub validation run 50316466874 passed the authorization/quotas and existing regression suite; [Validation run 50317509429](https://github.com/jasrasr/website/actions/runs/50317509429) passed the entire regression suite, including the new coaching/cost tests and real mobile Chromium UI test with synthetic responses. Actual provider calls, Hostinger HTTPS/private storage checks and physical-device validation remain G gates. Copilot review was not available because its quota was exhausted.

## Offline logging (v2.5.0; Milestone E implemented, PR #240)

If a live set save is unconfirmed, **Queue another set** allows additional completed sets to be saved locally in IndexedDB for the same authenticated account and visit. The original operation is not altered; up to 100 pending operations are retained, with an explicit pending count separate from server-saved history. Retry/reconnect or a same-account authenticated reload drains acknowledged operations in order. If the server rejects a stale/finished visit or conflicting correction, the queue stops and retains the unconfirmed operations for review; discard only the first retry after checking history. Queued sets do not restart a rest timer when synced later. Under **Offline logging**, explicitly enable offline access on a trusted HTTPS browser. The service worker caches only a neutral offline page and its small allow-list of public static assets; authenticated HTML, photos, API responses and credentials are never cached. After enabling and starting an online visit, reopen the tracker in airplane mode to log completed strength sets or timed cardio/other exercises (including MM:SS, distance, speed, incline, calories and heart rate) using that minimal locally saved visit, including the selected measurement units. On reconnect, same-account authentication and exact operation IDs drain the queue automatically; a different authenticated account removes the previous offline context without exposing or deleting its pending queue.

The minimal offline context expires 24 hours after the most recent authenticated refresh and is revoked by this app’s logout/disable or account switch. Offline access cannot verify a logout performed elsewhere until the app is online again, so enable it only on a trusted, non-shared browser profile. LocalStorage and IndexedDB are not encrypted and may be evicted. The offline page never starts or ends a visit, views history, or calls AI. If a visit has been finished elsewhere, queued records stop on the server conflict; they are not silently moved. Review all pending workouts in FIFO order, including original visit dates, time/offset, original units, and the current saved set versus a pending correction when available. If rejected, compare against saved history and optionally download a private pending-recovery JSON reference before manually recovering or discarding the first receipt. A matching operation ID is only a hint; retry verifies the exact server receipt. The recovery file is not an import/replay document and never clears the queue. Mixed strength/timed offline reopen and reconnect passed [GitHub validation run 77](https://github.com/jasrasr/website/actions/runs/50307519552), including same-account replay after an account switch. Conflict review, read-only recovery download and exact replay passed [validation run 81](https://github.com/jasrasr/website/actions/runs/50310192133). Home-screen packaging includes 192px, 512px, maskable and Apple touch icons using the original dashboard pulse mark; the static cache allowlist includes these public assets. [Validation run 82](https://github.com/jasrasr/website/actions/runs/50310849718) passed the full suite, including Chromium manifest/icon dimensions, offline cache, conflict review, demo isolation and exact replay. Actual iOS/Android home-screen installation and physical-phone validation remain under the release gate.

## Isolated public demo (v2.5.0; PR #240)

The demo entry is `demo.php` (intended URL: https://jasr.me/github/workout-tracker/demo.php). **Disabled by default**; only after automated demo isolation and the release hosting checks pass, explicitly set the server environment variable `WORKOUT_DEMO_ENABLED=1` for this project and verify HTTPS plus HTTP denial of the existing `storage/` tree, including nested `storage/demo/`. Leave it unset or set it to `0` to disable the route. No private configuration or member account creation is needed. Public demo credentials: username `Demo`, password `demo` (not a real User Management account).

Every login generates a random 256-bit cookie token, scoped to the demo entry route (Secure, HttpOnly, SameSite=Strict). The server derives an independent data directory under HTTP-denied, ignored `storage/demo/`; it never opens SharedIdentity or real account storage in demo mode. Each visit gets a validated copy of the tracked synthetic [JSON seed](fixtures/demo-seed.json): 70 finished visits (8 home), 266 exercises, 70 historical plans with feedback, 14 body measurements and $30 initial/monthly membership, June 17–December 17 2026. Gaps, plateaus, partial workouts and setbacks are intentionally represented. Try logging, plan changes, visit corrections, membership and dashboard settings; JSON/CSV exports contain only this session’s data. **Reset demo** revokes the old token and creates a fresh copy; **Exit demo** revokes it. No real account, paid AI, uploads, offline context, ZIP creation, imports or recovery routes are available. Do not enter real personal data.

Sessions expire after 24 hours fixed from login. The allocation gate caps active sessions at 48 and reclaims expired demo directories on subsequent login/reset; no background cron is needed. Each session is limited to 30 POST API operations per minute and 200 per lifetime; a 2 MiB pre-write aggregate storage limit and 200 KB request limit bound growth. Existing app validation remains active. If capacity is reached, retry later; server-wide ingress/rate limits and actual HTTP storage denial should also be verified during release validation. [Validation run 78](https://github.com/jasrasr/website/actions/runs/50309282337) passed fixture/schema tests and two independent PHP HTTP cookie sessions, including cross-CSRF refusal, reset, expiry, forbidden actions and separation from real routes. Demo sessions do not enable offline context or persistent client recovery; live set retries remain available in the current tab. Public credentials are not enabled in this PR or on Hostinger.

## Dashboard and portability (v2.4.0; PR #239)

Open **Customize dashboard** to show/hide/reorder optional cards and reset the default layout. Visit controls and quick logging remain fixed and accessible; an active plan is shown even when the planner card is hidden. Settings follow the authenticated account rather than the device. The rolling weekly recap compares the last seven calendar days with the preceding seven, showing distinct workout days, gym/home visits, recorded minutes, gym membership value and comparable exercise records. Personal records use actual dated measurements, not a coaching target. Small achievements are silent and recalculate from existing history. There are no extra AI requests.

Under **Body measurements**, optionally set private date of birth and height, then record body weight and optional scale-estimated body fat, muscle or water percentages. Current height and age at the measurement date determine whether an adult BMI can be calculated. Neutral weight/BMI graphs cover 30/90 days, six months, a year or all time, with the original measurement history and audited corrections/recoverable deletion. Original entered units are retained. Choose metric or US customary in **Customize dashboard**. The preference applies to manual and quick-review exercise inputs, edits, live sets, detail/history, charts, planner targets and body measurements. Existing canonical miles, mph and pounds remain unchanged; new explicit metric values retain original units with exact conversion. Named custom measures use their own units. Quick text should state km, km/h or kg explicitly (unlabelled text retains the existing parser conventions). Toggling display units does not rewrite history. CSV headers retain the canonical units and source values appear in the structured source-unit column.

Choose **Export exercise CSV** from history to export whitelisted exercise columns (detailed sets and custom measurements as JSON columns). User-controlled text is neutralized against spreadsheet formula injection; ZIP remains the complete private backup including original data, photos and settings. Dashboard/profile/measurements are stored independently in `<hashed-id>.dashboard.json`, guarded by private account scope and optimistic revision and included in ZIP exports.

Open an exercise detail and choose **Delete exercise** to remove it from statistics and future coaching while preserving its ID, photos, operation receipts and audit history. Restore from **Recoverable deleted exercises**. Explicit tracked visits remain independent membership/attendance events even with no exercises. Finish any open visit before deleting or restoring its entries; this protects in-flight live-set saves. The CSV marks deleted exercises; the complete ZIP retains them.

**JSON export and restore:** Open the history backup section and use **Download my JSON data** for the five versioned data components. Upload that JSON (or the existing ZIP’s standalone workouts.json file), choose merge or replace, and preview new, duplicate, conflicting and removed records. Merge blocks the entire operation on any differing record ID or conflicting singleton settings (membership, planner or dashboard); it never overwrites. Replace substitutes only supplied components. Type MERGE or REPLACE explicitly, and preview again if another device changed data. Restore is blocked when a visit or plan is open, and uploaded backups may contain only finished visits/plans. Account-scoped writes are serialized with an automatic private before-image backup and rollback journal; interrupted imports recover before the next account data request. A no-op merge creates no backup. Download the previous recovery JSON to reverse an import via replace. JSON is capped at 8 MiB, subject to PHP upload limits; photos are referenced but not embedded. Restore missing photo files privately from your ZIP before restoring entries that reference them. Photos are never deleted by JSON restore. Passwords and provider configuration are not included. Older unknown schema fields are rejected rather than silently lost.

D implementation has passed [GitHub validation run 73](https://github.com/jasrasr/website/actions/runs/50305040187), including synthetic PHP backup/restore and browser import preview/confirmation. Actual production data, physical phone and hosting validation remain G release gates. Do not treat the PR as a deployed release. Do not treat this draft PR as a complete release.

## Workout planner and local coach (v2.3.0; PR #238 merged)

Start a gym or home visit; then select the next starter plan or a later card in the rotation. The first card is prominent; later cards expand independently. Plans use a 15–120 minute time budget in 15-minute increments and estimate work, rest and setup. The 28-day agenda respects your preferred weekly workout days, all-seven-days default availability, weekday/date exclusions, one recovery day between projected workouts and pushed dates. It is advisory: manual work remains available every day. Push preserves queue position; skip rotates a fresh template instance; choosing a later card preserves the order of the others. Missed dates never discard cards.

The active plan stores its target snapshot separately from logged exercise entries. Log actual sets in the live form or actual cardio in the manual form (shortcuts fill only the exercise name). Review each exercise outcome, optional effort and reason; replace an unattempted exercise with a comparable movement, or add an available exercise. Temporary equipment problems do not change permanent settings. Finish the plan independently of the visit timer. Partial work remains in the visit; choose carry unfinished exercises or advance the rotation. History preserves the original target, selected alternatives and recorded results at completion; actual entry corrections drive future recommendations, without rewriting historical snapshots.

The no-key PHP coach uses comparable actual visits, detailed sets and reported effort. Default lookback is three comparable sessions. Unknown load is left blank; unknown effort holds. Maintained, light, moderate and bounded higher preferences can be overridden per exercise or per visit. Consistent comfortable effort can increase reps or cardio duration by a small step while retaining other variables (including known speed, incline and resistance); weight stays at the conservative known baseline rather than guessing equipment increments. Difficulty and long gaps reduce workload, time/equipment reasons alone do not reduce it, and discomfort blocks progression. Prior comparable data and a reason appear beside the target. These are general fitness suggestions, not clinician/medical guidance; private restrictions/BP notes are for reference, not automatically interpreted.

The planner is stored in `<hashed-id>.planner.json` under the existing HTTP-denied private storage with independent optimistic revision; the active visit guard and account scope prevent stale plan writes and cross-account submission. The ZIP includes it when present. No existing exercise or membership migration, no API calls and no paid AI needed. The last 20 plan outcomes display in the app; all snapshots remain in backup storage. Custom template creation, automated weight progression, advanced availability and full offline planning are deferred; actual phone/hosting validation remains a release gate.

Run `php workout-tracker/tests/planner.test.php` and the Chromium planner scenario in CI.

## Membership and gym visits (v2.2.4; PR #237 merged)

See the [master implementation plan](IMPLEMENTATION-PLAN.md) for the full roadmap. This initial slice replaces the previously hardcoded cost formula with optional, authenticated per-account membership settings. Configure the registration date/amount, monthly fee, scheduled debit day, and optional exclusive membership end date. Enter each actual debit as a correction for its nominal billing month; a correction changes both adjacent windows without shifting future default dates. Uncorrected recurring debits are assumed. Cost is computed in cents; zero visits has no average. The history shows cost, visits, per-cycle and accumulated cost per visit. Current-cycle and lifetime next-visit estimates are shown. A changed recurring amount/day preserves elapsed charges in the UI as corrections (unconfirmed charges retain assumed status); review the entries before saving. Rate-history, refunds, annual fees, pause/reactivation and cost-target analytics remain subsequent work.

New quick/manual UI saves mark a batch as a distinct visit and optionally home. One batch with multiple exercises on a date counts once; two batches count separately. Home entries remain in exercise/attendance statistics but not membership math. In settings, explicitly choose whether historical records use one visit per date or original legacy session IDs. No historical records are rewritten. For live visits, use the visit controls below. A quick batch without a live visit still creates its own visit.

Membership settings are stored in the existing private ignored storage directory as `<hashed-id>.membership.json`, using the framework JSON envelope and independent optimistic revision. No user amounts are seeded. The ZIP backup includes membership and visit JSON when present, as well as exercise records and photos. Test private storage HTTP denial, cross-user isolation, old history, correction boundary behavior and phone layout before deploying.

Run `node workout-tracker/tests/membership.test.cjs` and `php workout-tracker/tests/membership.test.php` in addition to the existing CI suite.

### Live visits (v2.2.0 preview)

Start a gym or home visit, then save as many exercise batches as needed against that visit. A gym visit counts once even with no logged exercises; a second visit on the same date counts separately. Choose Separate visit explicitly for an unrelated batch. The visit start date determines membership attribution, even if individual exercise dates are edited later. Live attachment currently requires the visit date; cross-midnight workouts can use that date. All older workout records are preserved. The timer uses server UTC timestamps and excludes pauses; open the tracker on another device to resume, pause or finish. After two hours without a saved exercise or lifecycle action, the running timer stops at the last confirmed activity and asks you to resume or finish. After finishing, select the recorded visit in the history editor below to correct its timestamps, location or elapsed minutes; corrections retain prior values. The default inactivity cutoff is two hours.

The sidecar `<hashed-id>.visits.json` uses the framework JSON envelope and per-user synchronization guard; revision conflicts are rejected rather than silently overwriting another device. Both sidecars are included when present in authenticated ZIP backups. Live visits do not change legacy entry dates or exercise history; attendance remains workout-day based. Visit controls are silent and sized for mobile. During an open visit, a separate rest countdown supports a 15–600 second setting, start/pause/resume, +15 seconds and reset. It uses timestamp deadlines and session storage for same-tab phone-lock/reload continuity, not cross-device synchronization. There is no sound or vibration; v2.2.2 adds optional automatic countdown after a logged set.

Run `node workout-tracker/tests/visits.test.cjs` and `php workout-tracker/tests/visits.test.php`. Before deployment, also verify two-device conflict recovery, paused/forgotten timer behavior on actual phones, backup contents, private storage HTTP denial and multiple same-day visits. The v2.2.4 follow-up adds explicit historical regrouping and browser recovery of one pending set request; full offline app-shell caching remains planned.

### Past visit corrections and inactivity settings (v2.2.3 preview)

Before starting or resuming a visit, choose **Inactivity timeout (minutes)**: 15–480 whole minutes, default 120. The visit stores its own threshold and applies it on all devices; earlier records without a setting retain 120 minutes. The next visit preselects the latest saved threshold. Pause or explicitly resume a forgotten visit before changing the current limit; a resume never silently adds the forgotten interval. This is an inactivity safeguard, not an exercise-duration recommendation.

Open **Past visits — correct or restore** and choose any finished server-backed visit (including a visit with zero exercises). Correct its start/end in your device's local timezone, elapsed minutes independently of pauses, or gym/home classification, then save. Unchanged timestamps retain exact seconds, even during a repeated daylight-saving hour. A changed start establishes the visit's local membership date; existing exercise dates, measurements and attachments are not rewritten. The previous metadata is audited; **Undo last correction** reverses the most recent correction without deleting the audit trail. If another device has changed the visit, reload the selected visit and review the latest revision before saving.

To add a forgotten exercise, choose the recorded finished visit under **Save exercises to** and enter its date. The new batch inherits that visit's location and stable ID, including when another visit is open. A changed revision is rejected; an open/finished status cannot silently switch. This covers explicit live-visit records, not legacy per-date/session history or standalone batches that lack a server-backed visit record. The v2.2.4 follow-up adds manual/backdated visit creation and explicit reassignment, including legacy/standalone records.

Run `node workout-tracker/tests/visits.test.cjs` and `php workout-tracker/tests/visits.test.php`. Validate same-day repeats, membership recalculation, date/time and DST corrections, late attachment to a finished visit, audited undo, conflicting saves and custom cutoff on a phone.

### Immediate live strength logging (v2.2.2 preview)

During an active or paused visit, enter an exercise, completed repetitions, optional weight and note. Tap **Log set** once; each completed set is saved immediately as part of an ordered set list for that exercise and visit. No empty or planned sets are created. The same visit/exercise has a separate live strength record from ordinary manually saved entries. The existing Details and Edit paths show and correct each saved set; charts derive totals from the ordered set list. A newly saved set extends the inactivity window. Enable **Start rest countdown after each saved set** to restart the existing silent countdown only when the server acknowledges the save.

A failed or ambiguous response shows **Retry same set**; the original payload and random operation ID are retained until the server confirms it. Exact replays never duplicate sets, even if another device has since finished the visit. A changed payload with a reused ID is rejected. Before v2.2.4, retries stayed in the same tab; see the following section for persistent recovery. Check history before discarding an unconfirmed request. Each exercise supports up to 40 current sets in this slice. Inline per-set edit autosave and per-exercise rest defaults are included in v2.2.4.

Run `node workout-tracker/tests/live-sets.test.cjs` and `php workout-tracker/tests/live-sets.test.php`. Validate response-loss retry, simultaneous devices, finish-versus-save, existing history, phone controls and backup restore on a non-production copy before deployment.

### Complete visit logging workflow (v2.2.4 proposed)

- **Correct saved sets:** expand the inline editor during an open visit. Change a rep count, weight or note; committing the changed field immediately creates an audited, revision-checked correction. A stale record is rejected rather than overwriting another device's changes. The full historical workout editor remains available after finishing.
- **Exercise rest defaults:** enter 15–600 seconds with a completed set. The newest recorded value for the same normalized exercise name becomes its future default on all devices. An optional automatic countdown uses the confirmed request's preset; corrections do not restart it. Start, pause, extend, reset and skip remain silent.
- **Recover interrupted set saves:** an account-scoped IndexedDB receipt is written before each live-set log or correction, retained until acknowledged and cleared only by its exact operation ID. Reopen after signing in to that same account or reconnect to retry the exact payload. Only one outstanding operation per account is allowed at a time; a competing tab cannot overwrite it. Sign-out warns about an in-flight or pending save. If browser storage fails, the open tab can still retry; storage eviction or clearing can lose a locally pending receipt. The app does not cache the authenticated page or entire history yet, so a fully offline cold start remains Milestone E. Pending browser-only receipts are not in server backups. This is private account-scoped storage, not browser-device encryption.
- **Backdated visits:** add a finished visit with start, end, elapsed minutes and location (including zero-exercise visits), while leaving an unrelated open visit intact. A same-tab retry reuses its creation ID. Pause an open visit to correct its recorded start/elapsed time before resuming. On history changes, the stable visit ID remains and original exercise dates stay intact.
- **Regrouping:** choose an existing finished target and explicitly select up to 100 prior exercise records to move. Original record/session IDs, data, photos and dates remain; the latest reassignment is auditable and individually undoable from workout history. An emptied server-tracked visit still counts as a visit; moving a legacy group partially can alter the inferred visit count, so review membership totals. Moving exercise records out of an open visit is rejected. No automatic migration or inferred regrouping runs on deployment.
- **Workout history:** the default visit view shows recorded visits (including empty visits), exercises grouped beneath them, and gym/home filters. Switch to individual exercises any time. Historical untracked records use the chosen membership legacy grouping or default session grouping. The membership and exercise charts use existing underlying measurements rather than replacing them with visit duration. Refresh from server manually or on returning to an idle screen; active editing screens are not automatically refreshed. Revision checks, rather than live push synchronization, protect conflicting changes.

Run the existing PHP/Node tests plus `node workout-tracker/tests/live-outbox.test.cjs`. CI also runs a real mobile-size Chromium test using synthetic API responses and real IndexedDB to exercise response-loss recovery, account switching, inline corrections and horizontal layout. This does not establish authenticated Hostinger behavior, Safari/Android behavior or production storage protection. Review the complete implementation plan before deployment.

## Quick entry — no API key required

1. Open the tracker after signing into user-management. Type a sentence such as **"1.16 miles at 3.3 on treadmill for today for 22 minutes"**.
2. Tap **Review workout**. The built-in PHP parser extracts exercise, distance, duration, speed, **heart rate (BPM)**, reps, sets, weight and date when stated. Nothing is sent to an external AI provider.
3. Review the compact result (e.g. Treadmill · 1.16 mi · 22 min · 3.3 mph), expand **Edit measurements or date** only if a correction is needed, then tap **Save workout** once.
4. A sentence with multiple recognized exercises (e.g. "treadmill 1 mile in 20 minutes, then 20 push-ups") creates multiple separate exercise entries as one atomic session. Trends remain isolated by exercise and measurement.
5. Dates default to the user's **browser-local current date**. Time defaults to the current local time at review. "Yesterday", "last Monday", an ISO date, and US numeric MM/DD/YYYY dates are supported for backdating. An optional time control exists under review details.

The parser is rule-based rather than a general LLM. It recognizes common exercises and explicit numbers but does **not guess missing values**. Unrecognized exercises use the collapsed manual entry form. It does not analyze photos.


## All-workout minutes and accumulated time (v2.0.0)

**Workout minutes — all exercises** is a second, independent graph below the existing per-exercise Progress over time chart. It ignores the exercise and tracking-tag selections above, and includes every saved entry that actually contains a recorded duration: treadmill, cycling, lifting, yoga, and other exercises. Each timed entry is one workout point, even if multiple exercises were recorded on the same day. Records without minutes are not assumed to be zero and are not included in totals. No existing data is modified or backfilled.

The chart has its own **Graph view** selector: **Each workout + running total** (default), **Each workout**, or **Running total**. The teal line shows the duration of each individual saved workout; the gold line shows accumulated minutes across all timed workouts in chronological order. A summary shows workout count, latest duration, overall minutes, and equivalent hours. The existing top-level Minutes summary uses the same accurate duration calculation.

For an entry with **33 minutes 18 seconds**, both the individual and total-duration series use **33.3 minutes** (not 33 or 18). Existing fractional-minute records remain supported. Previous custom metrics called Seconds are never silently repurposed into duration; update those records through Edit if needed.

The mobile chart reuses the existing collision-aware date labels, high-density canvas resolution and axis spacing. Multiple timed exercises on the same date still contribute separate points while the X-axis label is shown once. The all-exercises graph is independent of workout type, tracking tag and the original chart's selected graph view.

Run `node workout-tracker/tests/all-duration.test.cjs` to validate mixed exercise types, duplicate days, missing duration, accurate MM:SS, totals, display modes, mobile canvas layout and non-mutating history. CI uses entirely synthetic records. After deployment, verify both graphs on iPhone and confirm your existing workouts and photos remain intact.

## Mobile chart readability and workout-date labels (v1.9.0)

The **Progress over time** graph now renders at its actual phone width (including a Retina-resolution drawing surface) instead of shrinking a fixed 650-pixel bitmap. Its X-axis labels **as many distinct recorded workout dates as fit**, keeping first and last and skipping intermediate labels only when they would overlap. A separate accessible caption gives the complete first/last dates, including the year. On a typical iPhone with four cycling workouts on November 6, 8, 10 and 14, all four date labels fit. More tightly packed sessions remain plotted and contribute to totals even if not every date can be labeled.

The first plotted measurement is inset at least ~18 CSS pixels from the vertical Y-axis; the last is also inset from the edge. This fixes markers appearing on top of the axis. Y-axis numbers and guides are clearer and the highest data point receives extra headroom. Redrawing after a phone rotation/resize preserves the current exercise, measurement, tag and **Each workout / Running total / Both** setting. The existing values, cumulative totals, and private per-user storage are read-only and unchanged.

Check the mobile rendering with:

    node workout-tracker/tests/chart-axis.test.cjs
    node workout-tracker/tests/chart-modes.test.cjs

CI uses synthetic cycling records and checks sharp 320px phone layout, all four visible X-axis dates, separation from the Y-axis, dense-history collision avoidance, duplicate workout dates, and unchanged cumulative sums. It cannot establish actual browser rendering on Hostinger; confirm on your iPhone after deploying.

## Optional paid AI request limits and config protection (v1.8.1)

Both paid interpretation actions (`parse` and `parse_ai`) share one **per-account rolling request-count limit** of **5 per 60 seconds and 50 per 24 hours** by default. Requests are reserved atomically before external AI calls. When exhausted, the API returns HTTP **429** with `Retry-After`. Local parsing, edits, saves, photos and backups are not limited. Failed provider attempts count. The existing 1,800 maximum output-token setting is unchanged; quotas are **not billed-token or dollar budgets**.

A trusted, **non-demo central Super Admin** is exempt after project authorization and CSRF validation. Additional user exemptions must use **stable central IDs**, never names, in private `config.local.php`. Optional `request_limits` can set integer `per_minute` and `per_day` thresholds (1–10,000) and a string-list `exempt_user_ids`. The committed `config.local.example.php` template documents these settings; existing ignored config files and API keys are never overwritten. Invalid optional quotas make **paid AI unavailable only**, without interrupting dashboard history or free entry.

Per-user quota counters are stored as hashed-ID timestamps in ignored, HTTP-denied `storage/` files. No prompts or workouts are written to those counters. Preserve counters and lock files during Hostinger deployment and backup. The Workout Tracker `.htaccess` now denies HTTP access to `config.local` backup/editor variants such as `config.local.php.bak`, `config.local.php~`, `.config.local.php.swp`, and uppercase variants. **Verify HTTP 403 on Hostinger** with harmless fixtures and remove them; CI filename checks alone cannot establish server enforcement.

Validate with `php workout-tracker/tests/ai-limits.test.php` (quota rollovers, parallel requests, corruption fail-closed, identity exemptions and backup pattern checks).

## Exact workout duration and cumulative progress (v1.8.0)

**Fix for 33:18:** Type *"Treadmill, 0 incline, 2.07 mile at 4 mph for 33:18 min:sec, 180 calories"*. The local parser recognizes **33 minutes, 18 seconds**, instead of incorrectly reading **18 minutes**. It also understands *"33 minutes 18 seconds"*, *"33:18"*, and *"for 33:18"*. The optional AI fallback has a matching seconds field.

- **Form:** Cardio entries show **Minutes** and **Seconds (0–59)**. Seconds is now a dedicated field, not a user-defined metric. Any earlier user-created custom measurement called *Seconds* remains intact unless deliberately removed.
- **Storage:** Optional duration_seconds stores remaining seconds (0–59) and duration_minutes stores whole minutes when the seconds field is present. Charting calculates duration_minutes + duration_seconds / 60. Example: 33:18 is **33.3 minutes**.
- **Backward compatibility:** Existing records without duration_seconds retain their full previous duration_minutes value, including fractions. No migration, reset, deletion, or automatic edit. Old clients that omit the new field do not clear it. Edits remain revision-checked and audited.
- **Updating the October 31 saved entry:** In **Edit**, set Minutes = 33 and Seconds = 18. The old custom Additional measurements → Seconds = 18 can then be manually removed if redundant. **Nothing is changed automatically** in live Hostinger data.
- **Viewing:** Summaries and private workout details show 33:18 min:sec while calculations use 33.3 minutes.

**Progress graph:** Select an exercise and measurement. For additive measurements (distance, duration, calories, total repetitions, set count and lifted volume), the Graph view offers **Each workout + running total** (default), **Each workout**, or **Running total**. The two colored series share a timeline and legend. Accumulation is restricted to the selected exercise and tag filter, and missing measurements are excluded. **Speed, heart rate, incline and weight are not summed**; they show per-session trends only.

Example treadmill distances October 21, 22, 27 and 31: **1.16, 2.06, 2.05 and 2.07 miles**; running sums are **1.16, 3.22, 5.27 and 7.34 miles**. The four durations are 22, 37, 27 and **33.3 minutes**; running total **119.3 minutes**.

Test commands (synthetic files, never live records):

    php workout-tracker/tests/parse.test.php
    php workout-tracker/tests/duration.test.php
    node workout-tracker/tests/duration-trends.test.cjs
    node workout-tracker/tests/chart-modes.test.cjs

Verify the graph and edit UI on an iPhone after deployment, inspect old records/photos, and confirm the Hostinger webhook leaves runtime files untouched.

## Multiple photos, account navigation and remembered login (v1.7.0; issue #135)

**Photo uploads after saving:** Tap **Edit** on a previous workout, then scroll to **Add pictures to this workout**. Choose up to five JPEG, PNG or WebP images at once (max 5 MB each, 12 total per workout) using the phone's camera or photo library; tap **Add selected pictures**. Existing measurements and photos are not overwritten. The editor reports existing photo count and retains all earlier uploads. The upload is a separate CSRF-protected action, using the same authenticated user and revision-lock checks as other edits.

**View multiple photos:** Tap **Details** from Workout history. The private gallery displays every photo attached to that record in order, including an original legacy `photo`. Each full-size link uses only an entry ID and numeric image index (`?photo=<entry-id>&image=0`); clients cannot supply filenames or paths. All images remain behind central authentication and owner checks. The protected data files are still ignored by Git and denied by the web-server rule.

**How records remain safe:** Existing single-photo references `photo` remain unchanged. New filenames are appended to an optional `photos` array. The current `schemaVersion:1`, IDs, sessions, workout notes, dates and old entries are preserved. Uploads are checked (size, MIME, actual image data, path traversal and symlink rules), named uniquely, and attached atomically under `JsonStore::update`. If the entry has changed or a validation error occurs, newly staged uploads are removed and the old record is not modified. Photos are never automatically deleted. The account ZIP export includes every legacy and new image and fails if one is missing.

**User Management and sign-out:** The top of Workout Tracker provides a **User Management** link and a **Sign out** button. The sign-out form submits with CSRF to the existing central account portal, signing out **all connected JASR projects in that browser**. This is not a local-only logoff.

**Stay signed in:** The User Management login offers an optional **Stay signed in for 7 days on this browser** checkbox. **Unchecked remains the normal 30-minute inactivity timeout**, with a session-only cookie. Checked uses a seven-day, secure/HttpOnly/SameSite=Strict persistent session cookie with a fixed maximum expiry and server-side session lifetime. It is not enabled automatically for current sessions. After deploying, sign out and sign back in with the checkbox selected to activate it. Do not select it on shared devices. Logout, account disabling, password changes and permissions revocation still invalidate sessions. If hosting aggressively cleans PHP session files, server configuration may need adjustment; the new PHP session code raises the configured garbage-collection lifetime for remembered sessions.

**Verification:** GitHub CI exercises synthetic multi-photo uploads, cross-account image denial, missing-file ZIP safety and the existing Edit button. It also runs an isolated User Management HTTP test for normal versus remembered cookies, expiry and logout. On Hostinger, verify the portal's remembered sign-in behavior, cross-account photo denial, private storage HTTP 403, ZIP completeness and multi-file iPhone upload. No hosted accounts/records are used in CI. The hosting webhook must never delete `workout-tracker/storage/` or `user-management/data/`.

## Attendance and workout streaks (v1.6.0)

The mobile dashboard uses only the **existing workout dates** in the authenticated user's saved records. A day counts at most once, even if multiple exercises were recorded that day. **No migration, backfill, or change to existing JSON** is needed.

- **Last seven calendar days:** unique workout dates divided by eligible calendar dates in the seven-day window ending today, **not before the first logged workout**.
- **Last seven days, weekdays only:** the same rolling window but excluding Saturdays and Sundays from both the numerator and denominator. A gym workout recorded on a weekend still appears in the calendar view but does not count as an eligible weekday.
- **Overall calendar attendance:** unique workout dates since the **earliest saved workout**, inclusive, divided by all calendar dates through today.
- **Overall weekday attendance:** workouts on Monday–Friday since that first recorded workout divided by eligible Monday–Friday dates, inclusive.
- **Calendar streak:** continuous days with workouts; **weekday streak** skips Saturday and Sunday. The current streak does not reset until a full eligible day was missed; today is treated as unfinished.
- **Last-seven-day strip:** a small, phone-friendly view of attended days, missed weekdays, and weekends. These counts do not distinguish a home workout from a gym visit—any saved workout date currently means attendance.

Example from **October 21, 22, and 27, 2026**, evaluated Tuesday, October 27:

| Measurement | Attendance | Percentage |
| --- | --- | --- |
| Calendar, last 7 days | 3 / 7 | **42.9%** |
| Weekdays, last 7 days | 3 / 5 | **60.0%** |
| Calendar, since first workout | 3 / 7 | **42.9%** |
| Weekdays, since first workout | 3 / 5 | **60.0%** |
| Calendar streak | Current 1 day, longest 2 days | |
| Weekday streak | Current 1 eligible day, longest 2 days | |

The attendance percentage **3 / 5 is 60%, not 66.7%**. All calculations are browser-local date based; date-only arithmetic uses UTC calendar day numbers to avoid DST date shifting. They run on every data refresh and when returning to the page after midnight.

Run:

    node workout-tracker/tests/attendance.test.cjs
    node workout-tracker/tests/attendance-ui.test.cjs

The test data is synthetic and never touches Hostinger records. For on-device acceptance, verify the October 21/22/27 dates, weekday and calendar rates, first-workout start, week boundary, and mobile readability. Attendance stays read-only and has no new API endpoints.

## Heart rate tracking (v1.5.1)

Heart rate is an **optional first-class measurement** in beats per minute, saved as `heart_rate_bpm` (whole-number BPM from 1 to 300). It is separate from calorie estimates, treadmill speed and organization tags. The app does not estimate or diagnose heart rate and does not automatically read a wearable.

- **No API key required:** local descriptions such as **"Treadmill 1.16 miles for 22 minutes at 3.3 mph, heart rate 143 bpm"**, **"Walking 2 miles, average heart rate 128"**, **"HR 143"** attached to a recognized exercise, and **"145 bpm"** are parsed as an explicitly reported pulse. The parser does **not** mistake `1 hr 15 min` for a 15 BPM pulse or `at 145 bpm` for a treadmill speed of 145 mph.
- **Phone entry:** `Heart rate (BPM)` appears with treadmill, walking, running, cycling, rowing, swimming, elliptical and stair measurements in the natural-language review, manual entry and saved-workout editor. It remains accessible under **Show other measurements** for strength exercises.
- **Progress tracking:** select an exercise, then **Heart rate (BPM)** for a separate chart. The authenticated **Details** view and workout-history summaries display recorded BPM.
- **Existing records remain intact:** older JSON entries without `heart_rate_bpm` remain valid and are **not assigned made-up heart rates**. Editing an old entry without entering BPM does not add a new value. An older API client omitting this field cannot erase an already saved pulse.
- The optional AI fallback may also return `heart_rate_bpm` when explicitly stated. Any suggestion must be reviewed before saving. The number is associated with the workout, not a continuous heart-rate time series; use the notes or additional measurements for distinct heart-rate readings.

Run `php workout-tracker/tests/heart-rate.test.php` and the existing parser, edit and mobile-view tests. All tests operate on synthetic entries and temporary JSON files—not live Hostinger workout data.

## Authenticated workout details, photos and backups (v1.5.0)

From **Workout history**, select **Details** on any saved entry. The mobile-friendly panel shows date/time, notes, scalar and custom measurements, ordered strength sets, summary totals and prior edit versions. **Edit this workout** opens the existing revision-checked editor; there is no delete operation.

An attached photo appears in the details panel with an **Open full-size photo** link. The server accepts only an entry ID, verifies that the photo belongs to that user's saved workout, and checks the file is a non-symlinked JPEG/PNG/WebP within that user's protected storage. Images cannot be served by guessing a filename or asking for another user's record. The existing **storage/.htaccess** continues to block direct requests.

**Download my workout backup** sends a CSRF-protected, authenticated POST. PHP ZipArchive creates a temporary ZIP *outside the site* containing the existing account's JsonStore document and only its referenced private photos. The server reads data but never rewrites records, changes permissions or modifies the live photo folder. Incomplete exports fail if a photo is missing. On Hostinger, PHP **ZipArchive** is required; the UI disables backups if the extension is unavailable.

A separate Hostinger backup/snapshot should be taken **before deployment**, including the existing private JSON and photos. See **[BACKUP-RECOVERY.md](docs/BACKUP-RECOVERY.md)** for the exact checklist, secure download verification and controlled administrator recovery. There is intentionally no automatic Restore button.

Run the new tests alongside existing suites:

    php workout-tracker/tests/photo-backup.test.php
    node workout-tracker/tests/workout-detail.test.cjs

GitHub Actions installs ZIP support for a full archive-content check using **temporary synthetic data**. Production session authorization, Hostinger .htaccess behavior, ZIP downloading and physical iPhone layout remain manual acceptance checks and are not assumed to have passed.

## Flexible measurements and weighted sets (v1.4.0; issue #128)

Organization **tags** (such as strength or cardio) remain separate from **measured numeric values**. Filters still organize workouts by tag.

### Treadmill and other cardio

- Record miles, minutes, speed, incline and **calories burned (kcal)** independently. The local parser recognizes "treadmill 2 miles for 30 minutes, incline 5%, 320 calories"; it never guesses calories.
- Under **Additional measurements**, tap **+ Add measurement** to log user-defined numeric metrics such as **Elevation gain / ft / 250**, **Resistance level / (blank) / 7**, or **Heart rate / bpm / 132**. You can track up to 12 custom metrics for one workout.
- Progress charts match custom metrics by a normalized name plus unit. Keep that pair consistent across dates. Custom metrics allow signed values for measurements such as change from baseline.

### Multiple weightlifting sets in ONE exercise

- Select bench press, deadlift, or another supported strength exercise. Under **Individual sets**, tap **+ Add set** to record each load and repetition count in order, up to 40 sets in one workout record.
- Example on one date: **95 lb × 12**, **115 lb × 10**, **135 lb × 8**, **115 lb × 10**.
- Show **40 total reps**, **135 lb heaviest set**, **4,520 lb total volume** (95×12 + 115×10 + 135×8 + 115×10), and **4 sets**. The chart offers these separate strength-progress metrics.
- Bodyweight sets may leave the load blank. Do not report an average weight for sets with varying loads.
- Local natural-language parsing recognizes ordered wording such as "bench press 95 lb x 12, 115 lb x 10, 135 lb x 8". Review the result before saving; optional AI fallback remains opt-in.
- A legacy bench-press entry with a scalar reps/sets/weight summary remains a **legacy summary**. The application never invents individual sets from those totals.

### Persistence and privacy

- The per-user JsonStore files retain their current IDs, session IDs, timestamps, notes, photo references, tags, edit history, record order and schemaVersion 1 envelope. **No database migration, reset, delete or destructive import.**
- Optional per-record additions: calories_kcal (number/null), custom_metrics (array of name, unit, value), and sets_detail (ordered reps, weight_lb and note). Existing records without them still work.
- Older clients that omit these optional fields must never clear them. Edits remain authenticated, CSRF protected, locked, revision-checked and audited; stale edits return HTTP 409.
- Custom labels/units and numeric values receive strict server validation. The browser builds labels using safe textContent, not HTML injection.
- Before Hostinger deployment, **back up the ignored storage directory, JSON files and private photos**, verify the webhook does not wipe runtime storage, and compare old records before and after.
- Manual verification: save treadmill with calories/custom metric, save one bench press with different loads, refresh, edit the last set, and verify the original treadmill entries and uploaded photos remain accessible.

### New test commands

    php workout-tracker/tests/measurements.test.php
    node workout-tracker/tests/advanced.test.cjs

The new tests operate on synthetic data and temporary JSON files only. Existing parser, edit, security and mobile validation remain mandatory.

## Exercise-specific measurements and mobile layout (v1.3.2)

- **Treadmill:** the quick-entry review, manual form, and saved-workout editor show **miles, minutes, speed (mph), incline (%)** by default; reps, sets and lifting weight are collapsed under **Show other measurements**.
- **Walking/running/cycling/rowing/swimming/elliptical/stairs:** miles, minutes and speed are primary. **Push-ups/squats/sit-ups/lunges/crunches:** reps and sets. **Bench press/deadlift/weight training:** weight, reps and sets. **Yoga/plank:** duration and sets. Unrecognized/custom exercise names show all currently supported fields.
- Exercise field visibility is **presentation-only**. Every measurement remains in the page's controls—even when collapsed—so old records containing unusual values are not cleared by opening/editing an entry. **Show other measurements** now sits directly after the primary measurements, before tags or notes, and indicates when an older workout has extra saved values. Changing the exercise name dynamically refreshes its suggested fields without discarding values.
- Trends also offer measurements relevant to the selected exercise, plus any *nonstandard historical metrics* already saved for that exercise. No JSON schema changes or migrations.
- On **typical phones (375–560 CSS pixels)**, compact measurements use two columns while the exercise name, date, time, tag, and notes occupy a full-width row. On very narrow phones (360 CSS pixels and below), fields stack in one column. Native iOS date/time pickers remain enabled and must not overlap adjacent fields. Trend selectors and optional time/photo controls stack on narrow screens; form inputs use 16px text to avoid Safari focus zoom and buttons meet a 44px minimum touch height.
- Run `node workout-tracker/tests/edit-button.test.cjs`; it checks exercise-specific field visibility, Edit actions, unchanged saved records, placement of extra measurements, and the mobile date/time styling rules. A local Chromium preview with representative workout markup was checked at viewport widths **320, 360, 375, 390, 430, 560, 667, 768, and 1024 CSS pixels**: no horizontal overflow or date/mileage intersection was observed. That preview is **not a live production or WebKit/iOS device test**; verify the date/time pickers on a physical iPhone after deployment.

## Edit button repair (v1.3.1)

- Fix a JavaScript `DOMException` that prevented an existing workout's **Edit** button from opening its form. Empty CSS class tokens were being added to ordinary date/number fields; classes are now only added when needed.
- `app.js?v=1.3.1` forces browser refresh of the corrected code after Hostinger deployment; PHP storage schema and saved workout files are unchanged.
- `node workout-tracker/tests/edit-button.test.cjs` exercises the actual history click listener and populated editor with realistic class-token validation, including legacy workouts that have no tag or incline; the CI workflow now runs it.
- After deployment, tap **Edit** on both the October 21 and October 22 workouts. Each should open a prefilled form; **Cancel** should leave values unchanged. The live workout files must be preserved as before.

## Edit saved workouts, tracking tags and treadmill incline (v1.3.0)

- Under **Workout history**, select **Edit** beside an existing workout (select **View all entries** to go beyond the newest ten). The form preloads exercise, date, local time if stored, distance, speed, duration, reps, sets, weight, treadmill incline, tag and notes. Confirm to update **only that workout record**; **Cancel** makes no change.
- A tracking **tag** is an optional short label (e.g. `Cardio`, `Morning`, `Recovery`). Enter it before a new quick workout, adjust it in the preview, or attach it while editing a saved workout. Use the **Filter workouts and trends by tag** dropdown to narrow history and the metric chart. Local descriptions containing `#cardio` are recognized as a tag.
- Treadmill **incline_percent** is an optional separate measurement, not derived from speed/distance and not retroactively assigned to old entries. Log `treadmill 1.2 miles for 23 minutes at 3.5 mph incline 5%`, fill the incline in a preview/manual form, or edit an older treadmill entry. The chart's **Treadmill incline (%)** metric trends it separately.
- **No JSON migration or destructive initialization:** existing `storage/<hashed-user-id>.json` files keep the same filename and framework envelope (`schemaVersion:1`, `records`). Reads never rewrite records. Existing entries missing `tag`, `incline_percent` or `performed_at` remain valid. No prior values are automatically backfilled.
- **Targeted edits and recovery:** records are selected by original ID, edited under `JsonStore::update`'s exclusive file lock, and require the exact revision hash supplied by the authenticated GET. A conflicting concurrent edit returns HTTP 409 and saves nothing; missing IDs return 404. `created_at`, `session_id`, `photo` and unknown legacy fields stay intact; untouched records remain unchanged. Every actual edit appends a full prior record snapshot to `edit_history` before saving its new values, so previous values are retained for manual recovery. There is no delete operation.
- **Before deployment:** back up the *existing* ignored `workout-tracker/storage/` folder, including JSON, `.lock` files and private photos, and verify the Hostinger webhook does **not** run `git clean -fdx`, `rsync --delete` over runtime storage or an equivalent destructive cleanup. Do not reset or replace live JSON files. Backups stay outside the public web directory.
- **After deployment:** confirm the existing entry count, notes, dates and photos still exist; edit one known record and verify the other entries, session totals, tags and charts remain intact.

## Optional AI fallback (explicit and private)

**Local parsing stays the default and requires no AI key.** A secondary **Try AI interpretation instead (optional)** button appears below **Review workout**, including after the local parser fails or misreads a sentence. It is disabled until private credentials are set. It only sends your description when you deliberately tap the button, and the resulting suggestion must be reviewed before saving.

Hostinger setup (never do this inside GitHub):
 
1. Personal keys: configure the server-only master key and PHP Sodium, then use **Optional AI settings** over HTTPS to enter a personal provider key, explicitly select a model and optionally test it. Key entry alone does not activate AI.
2. Shared access: copy `config.local.example.php` to `config.local.php` by removing only `.example`. Set the fixed provider, model and secret key; explicitly set `shared_enabled` to true only if administrator-funded access is intended. Existing server-wide keys are **disabled by default**. Each account must request access, receive central super-admin approval and select the shared model. Changing key, provider or model invalidates earlier grants.
3. Keep local config, vault, usage, approval and quota records HTTP-denied. Verify HTTPS and Sodium on the deployed host, and retain private backups separately; regular portable ZIP/JSON exports do not include credentials or AI approvals.
4. Explicitly confirm the provider/model and data transfer before using AI. Review all suggestions. Local entry still works without a key, approval, or connectivity to the provider.

`config.local.php.placeholder` is a tracked, safe marker explaining the host-only file. It is **not** loaded as a config and must not contain a key. The app never auto-generates actual API credentials.

## Setup

1. Deploy workout-tracker beside 1-Framework and user-management on the same host. PHP 8.1+, fileinfo and HTTPS are required; ZipArchive is additionally required for backup downloads, and cURL is only needed for optional external AI.
2. In central user-management register project ID workout-tracker with path /github/workout-tracker/, then grant the intended account member access. Existing all-project access works once the project is registered.
3. Ensure storage/ is writable by PHP but inaccessible over HTTP. Apache/LiteSpeed must honor storage/.htaccess; verify a direct request for a private test file receives **403**. On nginx, configure a deny rule or use a private directory outside the public web root.
4. The tracked `storage/.placeholder` and `storage/photos/.placeholder` keep private directories in deployment. PHP creates per-user JSON files and photo subdirectories **automatically** when used. Only optional `config.local.php` is copied manually. Never auto-copy or overwrite an existing private config.
5. Back up private storage and photos. Preserve ignored files through GitHub webhook deployments.

## Architecture

- index.php: authenticated page/API, CSRF validation, optional authenticated AI fallback, per-user isolation, atomic multi-exercise writes using the shared framework JsonStore.
- parse.php: no-key text interpretation of workouts and relative or explicit dates.
- app.js / app.css: responsive, progressive entry UI, review and isolated exercise trends.
- storage/.htaccess: deny direct access to JSON records and photos. The authenticated photo endpoint now verifies user ownership and serves images privately.
- JSON follows the 1-Framework schemaVersion 1 records envelope, separated by hashed stable user ID.
- Saved exercises share a session_id, the chosen date, local time with UTC offset, and creation timestamp. Each batch is written atomically.
- Existing entries support revision-checked editing and retained previous values, optional calories/custom metrics, and per-set weights. Photo viewing and read-only account ZIP backups are available. OCR, automatic restore, body weight and blood-pressure logs remain future work.

## Verification

Run these from the repository root:

    php workout-tracker/tests/parse.test.php
    php workout-tracker/tests/edit.test.php
    php -l workout-tracker/entries.php
    node --check workout-tracker/app.js
    php -l workout-tracker/index.php
    php -l workout-tracker/parse.php

Also test the optional AI fallback with a safe test account/endpoint: disabled without credentials, enabled after server-only setup, failure without exposing keys, returned one or multiple activity suggestions requiring review, and no automatic saves.

The edit tests create an **isolated temporary JSON file**, start with three preexisting legacy entries, edit exactly one, and verify the other two remain byte-for-byte equivalent in decoded records; they also assert timestamps/photos/session IDs remain, the original values are preserved in edit history, bad inputs are rejected, and a stale revision cannot overwrite concurrent updates. CI runs these tests without touching Hostinger storage. Browser execution of the CLI tests is denied by `tests/.htaccess`.

The parser regression tests cover treadmill wording, sets/reps, multiple exercises, dates, durations and invalid text. Test separately on staging/Hostinger: authentication, viewer vs member permissions, CSRF, cross-account isolation, no-key parsing, one-time saves, private file HTTP 403, mobile display, storage persistence, upload size/type validation, and ignored-runtime backups.

## Initial treadmill record

The October 21, 2026 workout (1.16 miles, 22 minutes, 3.3 mph) is **not imported**. Enter it once after deploying the revised application.

## Mobile screenshots

Six October 21, 2026 screenshots have been prepared as a **separate import archive**. Their exact filenames and provenance are documented in [screenshots/README.md](screenshots/README.md). The screenshot images are not yet committed in this branch, so a gallery is intentionally not embedded here until the files have been uploaded to the repository.

The archive contains six matching WebP files under `workout-tracker/screenshots/`. It covers the dashboard, quick text entry, push-up example, review, separate trend chart, and manual-entry fallback. User-uploaded workout photos remain private and ignored under `storage/photos/`.

