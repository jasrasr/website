# Workout Tracker — implementation plan
December 17, 2026 | Requirements baseline; status updated December 18, 2026

## Scope and compatibility
Expand the existing PHP/JS/JSON tracker, not a separate app. Preserve authentication, per-user hashed JSON storage, shared JsonStore locking/atomic writes, CSRF, existing quick-entry parser, optional AI, private photos, backups, exercise IDs, session IDs and revisions. Inspect current code before migration. Back up data, version schemas, make migration idempotent and reversible. Never commit real user health, financial or credential data. Separate per-user history, visits/plans, membership, preferences, body measurements and encrypted credentials where practical; confirm exact layout during implementation.

## Visits and logging
A gym trip is a visit, containing multiple exercises and ordered sets. Multiple trips on one date count separately for membership; attendance days remain distinct. Historical records for the initial migration may be grouped by date where confirmed to represent one trip; preserve original IDs and do not silently assume this for ambiguous users. Support manual/backdated visits, quick natural-language logging, adding exercises to existing visits, and unplanned workouts. Home checkbox defaults unchecked (gym); home workouts count toward exercise statistics but not gym membership visits. Group history by visit, optionally filter location.
Start/pause/resume/finish visit; separate exercise duration and rest countdown. Editable start/end/duration during or after visit; preserve revisions. Timestamp-based timers survive phone locks. Configurable inactivity safeguard, proposed default two hours; provisionally stop at last recorded activity, prompt finish/resume/correct, exclude unconfirmed durations from averages while retaining exercises. Visual-only rest timer, optional auto-start after set, exercise-specific defaults, skip/extend/restart, large controls.
Autosave each set/change immediately, show saved/pending/failed. Resume unfinished server-saved visit from another device, including correcting forgotten end time. No complex live multi-device sync; revision checks prevent stale overwrites, preserve conflicting versions for review.

## Minimal offline logging
HTTPS PWA, scoped service worker caches application shell, IndexedDB queues unsent workout changes and minimum necessary account-scoped active workout data. No full offline dashboard or AI. After initial authenticated online load, support airplane-mode logging and reopening where storage persists. Automatically retry on reconnect/reopen, unique operation IDs and idempotent server writes; retain pending changes across expired login, require same-account reauthentication. Never leak cached data across accounts; protect logout with pending-data warning. Simple retry on failure. Browser storage eviction remains a limitation. Test iOS Safari and Android; do not rely on background sync.

## Membership analytics
Per-user recurring amount and billing day, initial payment, actual payment history, corrections, price changes and membership status. Generate assumed recurring payments on dashboard load, clearly distinguish from verified/entered payments; no cron required. Actual payment dates define cycle boundaries (start inclusive, next payment exclusive); one-off date corrections affect adjacent cycles but not recurring schedule. Monthly cost per gym visit = cycle expense / gym visits; lifetime = total payments / total gym visits, including initial fees and zero-visit periods. Zero denominator displays unavailable, not zero. Show total spend, projected cost after next visit, historical trends, optional cost target and visits needed (ceiling of cost/target). Handle pause/cancel; exact refund/annual-fee treatment to be finalized. Recalculate on edits/deletes/restores.

## Planner
First release automatically supplies conservative beginner general-fitness routines, no manual template setup required. Reusable endless rotation queue plus calendar/agenda; not tied to weekdays. Next recommendation prominent, choose any later card now without disturbing relative order of others; completed templates cycle back. Push retains next position, skip advances instance without deleting template; missed dates do not silently skip. Planned versus actual separate; add/skip/replace exercises. Lightweight manual alternatives targeting similar movement/muscles; separate progression histories, no equipment availability tracking. Substitutions count toward completion; unattempted work not failure.
Standard gym equipment assumed except user exclusions; temporary unavailable equipment not permanent exclusion. Per-user preferred duration in 15-minute increments starting at 15, override per visit; estimate rest/exercise time and prioritize. Weekly visit goal, all seven days available by default, recurring weekday exclusions and temporary date exclusions; manual logging always allowed. Respect recovery and avoid rigid scheduling. Mobile agenda rather than cramped calendar.
Partial workout saves actual work; offer carry unfinished items forward or advance, per-user default or ask. Optional skip/end reason: time, equipment, exhaustion, attempted but unable, discomfort, other/unspecified, optional note. Time/equipment/unattempted do not count as performance failure; exhaustion may reduce volume, inability informs target, discomfort warrants caution. Both coaches use reasons.

## Local adaptive coach
Rule-based PHP, independent of AI. Exercise-specific conservative progression using actual comparable history: weighted exercises weight/reps/sets; bodyweight reps/sets; cardio duration/speed/distance/incline/resistance. Change one variable at a time; e.g. increase reps at same weight, then modest weight increase and lower reps after consistent comfortable success. Hold/reduce on difficulty, account for gaps and gradual return. Known exercise baseline from history; unknown conservative introductory targets, no max testing. Future targets adapt to actual performance even on another card; completed plans/history remain historical.
Intensity 0 maintain, 1 light default, 2 moderate, 3 aggressive within safety bounds; global per-user preference and per-exercise/workout override; distinguish preferred/effective intensity. Compare last three comparable sessions by default (per-user configurable), adjust bidirectionally, conservative with insufficient data. Optional effort easy/appropriate/hard; missing is unknown. Explain adjustments, show prior weights/reps/sets and records. Exact exercise thresholds/increments and recovery rules require testing; avoid medical claims, breath holding or unsafe escalation.

## Optional AI coach
Off by default, explicit manual request only; no API calls on page load, logging or routine planning. Provider adapters OpenAI, Anthropic, Google Gemini, extensible; shared data preparation/coaching logic, model discovery, errors and usage. Longer-term trends, plateaus, explanations and questions; proposed changes require user approval, never silently apply. Local coach remains functional on outage, quota or missing key.
Per-user personal provider keys/configurations, preferred provider/model. Validate key, discover/filter supported models where API permits, select and test inference; model listing does not guarantee billing/access. Simple relative cost tiers/ranking based on estimated typical request cost, dated pricing catalog if needed, unknown last; no silent fallback to pricier model or shared key. Shared admin key requires explicit user request and individual approval, revocable immediately for subsequent requests, usage limits/audit; personal keys unaffected.
HTTPS, authenticated CSRF-protected masked key input, PHP Sodium authenticated encryption at rest, master key outside webroot/repo, restricted permissions, decrypt server-side only, no secrets in browser/logs/errors/exports, show last four/status/last validation, replace/remove, no admin reveal UI. Server operator can decrypt; not zero knowledge. Verify Sodium, prevent SSRF and credential leakage. Minimize personal data sent to providers and disclose transfer.

## Dashboard and achievements
Mobile-first, large touch targets (at least 48 CSS px for key controls), readable at arm's length, no horizontal scrolling, prominent Start/Resume and quick entry. Per-user show/hide/reorder cards, persist layout, reset default. Prioritize next workout, attendance, achievements and membership value. Weekly local recap compares attendance, duration, exercise improvements, records and membership value; no AI tokens. Celebrate small wins with subtle silent visual badges/progress, no interruptions or negative messaging. Track comparable exercise records (weight, reps, cardio duration/pace), consistency and cost milestones. In-app reminders only in first release.
US customary default, optional metric per user; retain original units and normalize calculations without cumulative rounding.
Optional private profile date of birth (derive age), height; body measurements weight, calculated adult BMI, optional scale estimates body fat, muscle mass, water and other supported fields. Manual entry; label estimates, no diagnostic claims. Separate history; optional compact weight and BMI trend graphs, current value/change, 30/90 days, six months, year, all time. Neutral gain/loss presentation.

## Corrections and portability
Edited values authoritative for all affected charts, records, summaries, membership and future targets; subtle revision-history icon, preserve originals. Soft delete and restore, exclude deleted records from calculations, recompute on restore; define empty visit handling explicitly. JSON backup/restore and CSV exercise export; include history, membership, plans, preferences, body measurements; exclude passwords/API keys. Import mutually exclusive merge or replace modes, preview duplicates/new/conflicts, stable IDs and schema validation, no silent overwrite, automatic safety backup and explicit confirmation before replace. Enforce user isolation and transactional/rollback-safe writes.

## Public demo
Username Demo (D E M O), password demo, intentionally public and restricted. Seed six months of entirely synthetic history June 17–December 17 2026, $30 monthly membership, roughly 2–4 visits/week, strength/cardio, home visits, partial workouts, gaps, plateaus, setbacks, effort ratings, body measurements and records. Use schema-compatible reusable JSON fixture, no real personal data. Isolate each visitor's mutable demo session from other visitors and canonical seed; resettable, no admin or AI access, rate/resource limits, no real account access. Do not enable public credentials until isolation is tested.

## Delivery sequence
1. Inspect existing schema/auth/UI, backup and migration tests.
2. Visit model, autosave, timers, edits/deletion, membership analytics.
3. Planner, local coach, substitutions and partial workouts.
4. Dashboard, achievements, measurements, units and portability.
5. Minimal offline queue and cross-device recovery.
6. Optional AI adapters and shared-key controls.
7. Demo seed/isolation, mobile QA, documentation, version bump and deployment verification.
Sequence is proposed; all above are first-release scope unless explicitly deferred. Use incremental reviewable changes, preserve production data, update README/changelog and version with releases.

## Acceptance tests
- Existing records, revisions, photos, auth and quick entry survive migration; repeat migration safely.
- Multi-exercise visit counts once; two same-day trips count twice but one attendance day; home excluded from membership.
- Zero visits, initial fees, assumed versus actual payments, corrected dates and price changes produce correct cycle/lifetime results.
- Queue push/skip/out-of-order choice, substitutions, partial carry-forward, blocked days and duration limits behave as specified.
- Coach adapts upward/downward, handles missing effort and gaps, does not penalize unattempted work, never needs AI.
- Timer survives lock/reopen, pause and manual correction; stale visit prompts, phone-start/computer-finish after sync.
- Airplane mode after caching, offline reopen, expired login, reconnect/retry, duplicate protection and conflicting edits; account isolation.
- Edit/delete/restore recalculate all derived data; import preview, merge idempotence, replace backup and rollback.
- Metric conversions preserve original values; BMI and trend ranges correct; dashboard preferences persist.
- AI disabled by default; explicit requests only, key encryption/redaction, provider failure, shared approval/revocation, cost sorting.
- Public demo isolation/reset, six-month seed and $30 billing; no access to real data or AI.
- Mobile touch targets, accessibility, visual-only timers/celebrations, no horizontal scrolling.

## Deferred enhancements
Custom routine creation/duplication and advanced template editing/imports; goal-specific coaching (strength/endurance/weight management); advanced substitution/equipment logic; optional email notifications for reminders, weekly summaries, achievements and attendance with frequency preferences; smart-scale/Apple Health/other fitness platform integrations; broader offline dashboard/AI not in initial scope.

## Open technical details
Confirm exact storage schema, legacy grouping rules, progression thresholds, membership exceptions, provider compatibility/pricing maintenance, offline cache retention and conflict UX during implementation. This document records requirements, not completed features.

## Implementation contract and milestone gates (revision 1.1 — 2026-12-17)

This is the authoritative design, not a claim that the release is implemented. Deliver in reviewable feature branches; no automatic production deploy or merge. Start with a vertical membership/visit slice, then build the rest of the first release.

| Milestone | Exit criteria |
| --- | --- |
| A — Membership and visit foundation | Remove existing hardcoded cost constants; private revision-checked settings, actual/assumed cycle dates, zero-visit handling, lifetime/current/next-visit metrics and historical cycle table; explicit new visit identity and home classification; unchanged legacy records. |
| B — Active visits | Server-authoritative visit lifecycle, add-to-existing and grouping UI, set autosave/idempotency, edit/restore and timestamps, rest timer and stale visit guard; backup coverage. |
| C — Planner and coach | Starter machine/cardio routines, endless queue, calendar projection, time budget, availability, optional effort/skip reason, adaptive comparable-session rules with safe defaults and explanation. |
| D — Dashboard and portability | Achievements, weekly recap, card layout, measurements, units, recoverable deletion, JSON/CSV and previewed merge/replace. |
| E — Offline and demo | Minimal authenticated offline workout shell/outbox, verified reconnect/reauthentication; isolated public demo and six-month synthetic JSON dataset with $30 recurring membership. |
| F — Optional AI | Personal encrypted credentials, provider model discovery/test, cost tiers, manual request, shared-key approval/revocation, no hidden fallback. |
| G — Release gate | Complete acceptance matrix, accessibility and phone QA, backup/restore and hosting deployment verification, release version/changelog. |

### Membership and record contracts
- Store currency in integer US cents, use ISO local date-only strings and stable nominal billing-month keys. A correction replaces that month's assumed debit rather than adding a second charge. Never generate another charge for the initial registration month. A cycle starts on its actual debit date (or assumed date until corrected); the next debit date is exclusive. Reject crossed/duplicate cycle boundaries. Do not count future charges or visits in paid-to-date totals. A void/no-charge cycle and refunds/annual fees require explicit ledger events in a later milestone; a rate change must be effective-dated or represented by preserved historical overrides, never silently rewrite history.
- Initial charge covers the first cycle including any registration fee. A cancelled membership ends on an explicit exclusive date; later workouts do not reduce membership cost. Future cancellation or pause/reactivation rules should use effective-dated membership intervals. Current cycle is not directly comparable to closed cycles without an in-progress label.
- Preserve all old session IDs and exercise IDs. Legacy grouping by day is an explicit per-user choice (confirmed for the requesting user's history); otherwise preserve legacy batch session identity, grouping unassigned records by date. Explicit new visit IDs take precedence. One batch on a date is one visit, independent of exercise count; home visits never enter membership denominator. Live visits now allow separate exercise batches to share a visit ID. A standalone batch still creates a separate visit. No rewrite or destructive migration needed for milestone A.
- Per-user membership settings use the same authenticated stable user hash and ignored HTTP-denied storage as exercise history, with an independent JsonStore envelope/revision. No personal payment values are committed. The backup now includes the membership and visit JSON sidecars when present; keep private server backups as well.
- Changes to membership or exercise data are authoritative for derived charts; calculation code is pure/read-only. Zero visits means no average (not zero). More visits reduce average only with fixed cost; a new payment can increase it.
- Treat all optional health fields and coaching data as private. Routine recommendations are general fitness, not treatment; no max-effort testing, forced increase, breath holding, or progression through pain. Include optional privately entered exercise restrictions/BP notes rather than medical-record integrations or hard-coded individual diagnoses; a clinician's restrictions take priority. Unknown effort does not justify aggressive increases. Intensity 0 holds or reduces, never increases. Three comparable sessions is a default, not a claim of medical clearance.
- Existing optional AI parser currently uses server-wide config. In milestone F, gate **all** paid routes (including that parser) behind personal credentials or explicit per-user shared access, deny demo traffic, and keep the no-key parser working. No credential data in normal backup/export. Do not enable public demo login until complete session isolation and AI denial are verified.
- First-pass scope excludes custom routine authoring/import, specialized fitness goals, email, smart-scale sync, advanced equipment availability; maintain the deferred backlog above.

### Current implementation status
| Milestone | Current repository status | Pull request / version |
| --- | --- | --- |
| A — Membership and visit foundation | Implemented and merged | [#237](https://github.com/jasrasr/website/pull/237), v2.1–2.2.4 |
| B — Active visits | Active-visit implementation merged; offline and release checks remain under E/G | [#237](https://github.com/jasrasr/website/pull/237), v2.2.4 |
| C — Planner and coach | Implemented and merged; backend and mobile Chromium validation passed | [#238](https://github.com/jasrasr/website/pull/238), v2.3.0 |
| D — Dashboard and portability | Implemented and CI-tested; pending review/merge | [#239](https://github.com/jasrasr/website/pull/239), v2.4.0 |
| E — Offline and demo | In progress; multi-operation queue and neutral strength logging shell | v2.5.0 draft |
| F — Optional multi-provider AI | Planned | — |
| G — Release validation | Planned; actual phone and hosting acceptance not yet verified | — |

The A–G names and exit criteria in this plan are the canonical roadmap. A merged PR means the code is in main, not that the production deployment or every original acceptance criterion is verified. Update this table, the detailed checkpoints, README and CHANGELOG with implementation slices and merge/validation evidence; retain historical checkpoints for accountability.



### Milestone B implementation checkpoint — 2026-12-17 (proposed v2.2.0)

Implemented in the foundation branch: per-user server-backed start/pause/resume/finish, explicit exercise attachment to open visits, gym/home classification, stable visit identity including zero-exercise visits, same-day repeats, two-hour stale timer with confirmation, audited latest-finished duration correction, revision conflicts, and backup inclusion of membership and visit sidecars. New tests cover lifecycle and membership counting. The v2.2.1 follow-up adds a silent manual rest countdown with large controls and same-tab timer recovery. Remaining B: full per-set autosave/idempotency, general past-visit grouping/editing and restore, explicit start/end-time corrections, configurable inactivity, auto-start rest countdown on set completion, richer cross-device refresh and offline recovery. Keep B open until these and the deployment validation gates are satisfied.


### Milestone B checkpoint — 2026-12-18 (proposed v2.2.2)

The live strength logger now immediately persists each explicitly completed set in the current visit, with ordered sets, operation-ID replay protection inside the existing guarded JsonStore write, updated inactivity evidence, and optional silent automatic rest restart after server confirmation. Same-exercise live entries are distinct from existing manual exercise entries. The existing revision-checked entry editor supports corrections; retry receipts survive history edits. Pending retries are held only in the current tab memory. Remaining B: inline per-set edit autosave, persistent pending-write recovery, broader past-visit editing/grouping/restore, timestamp corrections, configurable inactivity, per-exercise rest defaults and richer cross-device refresh. Milestone B is still open; deployment and mobile/backup acceptance remain unverified.


### Milestone B checkpoint — 2026-12-18 (proposed v2.2.3)

Implemented: per-visit configurable inactivity (15–480 minutes, 120 default for legacy rows; change on start/resume; latest choice preselected), arbitrary finished server-backed visit selection, revision-checked date/start/end/elapsed/location correction, audited undo of the latest correction, and explicit late exercise batch attachment to finished visits. Editing the visit anchor updates membership calculations without rewriting associated exercise records. No new storage file is needed; existing private visit backup includes the new fields and audit. Remaining B: inline per-set corrections/autosave, persistent pending-write recovery, manual/backdated visit creation and reassignment of previously saved exercises (including legacy/standalone grouping), per-exercise rest defaults, cross-device refresh. Recoverable deletion and full backup/restore acceptance remain required under the overall implementation contract. Milestone B is still open; deployment and mobile QA remain unverified.


### Milestone B checkpoint — 2026-12-18 (v2.2.4; PR #237 merged)

Implemented in PR #237: inline audited set corrections on field change with revision protection and idempotent receipts; exercise-specific persisted rest countdowns, skip; account-scoped persistent IndexedDB recovery of one pending live set write with server-side scope check, same-account reauthentication, exact conditional clear and reconnect/reopen retry; manual/backdated finished visits, paused visit time correction, explicit finished-visit reassignment of selected prior exercise rows with latest-move undo, grouped exercise history and location filter, and manual/foreground cross-device refresh. Preserve IDs, measurements, photos and existing audit; no automatic production migration. Feature implementation for Milestone B passed checks and was merged in PR #237 (merge commit `6229756f4f9632bfb681d8bbc9d3deac4722fff9`). Scope boundaries: full offline shell, multi-operation offline queue and offline cold reopen belong to E; recoverable deletion/full import/export to D; production mobile browser and backup restoration/hosting acceptance to G. Account-specific browser receipts are not encrypted device storage and are subject to eviction. No production deployment or user data access. The production validation gate remains open.


### Milestone C implementation checkpoint — 2026-12-18 (v2.3.0; PR #238 merged)

Starter rotation and 28-day agenda, push/skip/choose later, 15-minute time increments, recovery days/availability, gym/home alternatives, per-user preferences with per-exercise/visit intensity, active-plan linkage to a saved visit, separate actual entries, explicit outcomes/effort/reasons, carry-forward/advance, conservative local progression/hold/reduction and explanation, independent optimistic revision and private ZIP included. Targets stay snapshots; corrected current records guide future targets. Automatically increasing weight without a reliable equipment increment is deliberately not implemented; the coach will hold or reduce volume and progress reps/time conservatively. Private health notes are user reference only. Weekly goal counts workout days, with a recovery-day preference; deliberate extra visits remain allowed. Custom routine authoring, full offline and optional paid coach remain later scope. Backend and mobile Chromium checks passed and PR #238 was merged (merge commit `09ef9afa513684bcf15f1b546475d7a034feaa32`); production release validation remains open.


### Milestone D checkpoint — 2026-12-18 (v2.4.0; implemented, review pending)

Private card order/visibility/reset, weekly recap, comparable records/quiet achievements, neutral body-measurement/profile history with original units, adult BMI, period-filtered weight/BMI graphs, measurement corrections/soft deletion/restore, authenticated read-only exercise CSV and ZIP inclusion of the private dashboard sidecar. Recoverable exercise deletion and restore exclude deleted actuals from all GET-driven summaries while retaining independent explicit visits, photos, and operation receipts; open visit entries are protected. Exercise-wide metric inputs, live sets/edits, charts/coach display, and original-unit retention passed PHP, Node and mobile Chromium tests. Versioned five-component JSON export, validated merge/replace preview, account-wide transaction guard, stale-preview rejection, automatic private recovery JSON and rollback journal are implemented; tests include simulated partial failure and interrupted recovery. Design limits: conflicting singleton settings block merge, replace affects only supplied components, open visits/plans block restore, 8 MiB JSON limit, photos remain in the private ZIP and must already exist to restore their references. PR #239 is based on main and [validation run 73](https://github.com/jasrasr/website/actions/runs/50305040187) passed, including all three mobile workflow scenarios and simulated restore failures. Feature implementation is complete for D. Physical-device, real backup restoration with photos, and Hostinger deployment checks remain under G. Visit and quick entry remain fixed, and active plans remain accessible. Do not confuse an incremental branch with production release.

### Milestone E checkpoint — 2026-12-18 (v2.5.0; in progress)

Extend the single-account IndexedDB receipt to a bounded FIFO (100 operations), including migration-by-read of a prior single receipt. Queue additional completed strength sets explicitly while a previous set is unconfirmed; never mutate the original payload. Only the queue head can be acknowledged/removed; reconnect and same-account reauthentication retry in order. Distinguish locally queued from server-confirmed results and stop on an unresolved server conflict. The existing open visit must already exist on the server; do not fabricate visits or timestamps offline. Added a neutral static-only service worker, optional 24-hour minimal trusted-device context (revoked by this app’s logout/disable and any authenticated account change), offline strength entry/reopen and online reconnect. It does not cache authenticated HTML, API data, private photos or credentials. Sign-out elsewhere cannot be detected while disconnected; browser-local storage is not encrypted or guaranteed persistent. Real Chromium simulated-offline regression added, full CI pending. Still needed: cardio/other workout logging, queue conflict recovery, isolated demo fixture/session setup, PWA install and physical-phone QA. Public demo remains disabled.
