# Changelog

All notable changes to this project are documented here. Format is loosely based on [Keep a Changelog](https://keepachangelog.com/). Entries through 2026-09-09 are backfilled from `git log`; the dashboard footer's Rev/Updated values track `lib/version.php`, bumped alongside new entries here.

## Unreleased

## 2026-12-30
- Rev 1.13.0: Daily chart combines consecutive days with an unchanged unresolved total and no activity into one date-range column (trend cards still count each day). Number labels stay next to their points: event-date counts that repeat the observed count are not printed, and a label with no free nearby spot is omitted instead of moving to the top of the chart. Repaired two stale assertions in `tests/daily-chart-test.js`.

## 2026-12-21
- Rev 1.12.1: Each pull now records what started it (`trigger`: manual with token, page load, or scheduled) in the API pull log and snapshot history, shown as a Trigger column. Earlier entries show a dash. No IP address is stored; use the web host's access logs for that.

## 2026-12-18
- Rev 1.12.0: Added event-date comparison series to the daily chart, shown beside (not replacing) the existing snapshot-based New and Resolved/Closed counts. They count tickets by their own created/resolved/closed timestamps on the Eastern day, via `lib/EventActivity.php`; each pull stores them as `eventActivity` in its snapshot, with resolved/closed timestamps cached in `api-state.json`. Collector failures here are recorded and never fail a pull. Optional `event_window_days` config (default 7). Existing `activity` counts are unchanged. Tests: `tests/event-activity-test.php`, `tests/event-chart-test.js`.

## 2026-11-20
- Rev 1.11.1 shortens isolated spikes in the organization chart by default, labels them with the actual ticket total, and offers a full-scale view.

## 2026-10-23
- Rev 1.11.0: Renamed the organization dashboard to `org.php`, kept `index-org.php` as a compatibility redirect, and added each displayed organization's new-ticket count and percentage of the visible-history total.

## 2026-10-21
- Rev 1.10.0: Remember successful review logins for seven days; Lock forgets the saved login.
- Continue batch AI review after a failed ticket and list failures for manual review or retry.
- Persist validated AI reviews encrypted per ticket, restore them across reloads, and reuse them without AI calls until ticket content changes. Ignore age and timestamp-only changes. Add Force new AI review and display review time/cache status.
- Validate cache reuse, change detection, forced refresh, credential isolation, malformed storage, and batch continuation with synthetic regression checks; run the cache checks in CI.

## 2026-10-20
- Added an **Open all ticket tabs** action to the private review queue. It opens the complete loaded unresolved queue in the current browser after confirming the ticket count, reports blocked tabs, and explains how to use Chrome and allow site pop-ups. Rev 1.9.0.

## 2026-10-14
- Return HTTP 422 for handled review failures to avoid gateway error-page substitution, log safe request/stage/error codes, and explain AI upstream HTTP failures without exposing provider response bodies. Rev 1.8.4.
- Added content-hashed JavaScript/CSS URLs to the review page and replaced its hard-coded v1.0 footer with the shared revision/date, so refreshed pages request updated assets after deployment. Rev 1.8.3.
- Hardened private review JSON error handling, added safe request/stage diagnostics, and reduced AI HTTP timeout to 40 seconds. Non-JSON responses now identify the operation, ticket, HTTP status and elapsed time. Rev 1.8.2.

## 2026-10-13
- Removed the private ticket review link from the main dashboard. Review remains available by direct URL only, like the organization dashboard. Rev 1.8.1.
- Added a private, read-only ticket review workspace with full conversation pagination, priority/age/SLA ranking, AI recommendations with verified evidence quotations, editable drafts, and sequential queue review. Rev 1.8.

## 2026-09-25
- Fixed the organization collector never detecting new tickets: it combined all whitelisted agents into one `agent_id:A OR agent_id:B ...` Freshservice filter query, and that endpoint silently caps any single query at 10,000 results. With 7 agents' full ticket history combined, the query exceeded the cap and the truncated result never included recent tickets. `api/collect-org.php` and `FreshserviceClient::listTicketsForAgent()` now query one agent at a time (each well under the cap, same as the main dashboard's own agent) and merge the results. (Rev 1.7)

## 2026-09-24
- Removed the "By organization" link from the main dashboard's header; `index-org.php` still works, just unlinked.
- Gave the organization report its own collector (`api/collect-org.php`) and storage files (`storage/org-api-state.json`, `storage/org-api-snapshots.json`), so it can track a configurable whitelist of agent IDs (`org_agent_ids`) instead of the single `agent_id` the main dashboard tracks. The main dashboard's unresolved/goal numbers are unaffected. (Rev 1.6)

## 2026-09-23
- Added `index-org.php`: a read-only dashboard charting new tickets per day, stacked by requester organization (email domain only; full addresses are never stored). Does not modify or depend on `index.php`. Linked from the main dashboard's header. The collector now requests the requester's email from Freshservice and tallies new-ticket counts by domain per pull, capped to the top 8 domains plus Other. (Rev 1.4)
- Fixed the collector: `?include=requester` isn't supported on the `/api/v2/tickets/filter` endpoint used for the main ticket list, and broke every ticket pull with `HTTP 400`. The bulk `include` param was reverted, and the requester's email domain is now looked up with one extra per-ticket call, made only for tickets new to local state (the only ones a "new ticket" org count ever applies to). (Rev 1.5)

## 2026-09-15
- Added a day-of-week abbreviation (M/T/W/TH/F/SA/SU) under each x-axis date label on both dashboards' charts. (Rev 1.3)

## 2026-09-10
- Added `index-simple.php`: a lightweight, read-only dashboard showing one chart of daily unresolved, new, and closed/resolved ticket counts. Does not modify or depend on `index.php`.
- Added `lib/version.php`: shared `APP_REVISION`/`APP_UPDATED` constants, surfaced in the footer of both dashboards.
- Added this changelog.
- Added per-point value labels to the simple dashboard's chart, colored to match each series, so exact numbers are readable next to each date. (Rev 1.1)
- Linked the simple dashboard from the main dashboard's header. (Rev 1.2)

## 2026-09-09
- Improved chart x-axis date label contrast for readability, with test coverage.
- Defaulted activity cards to the latest completed workday instead of the in-progress current day, with test coverage.

## 2026-09-08
- Added 7, 14, and 30-day trend analysis cards with a least-squares tickets-per-day slope, documented the calculation, and added tests.
- Distinguished missing trend activity from a measured zero instead of conflating the two, with tests.

## 2026-09-06
- Added hierarchical ticket classification analytics (category › subcategory › item), with documentation and tests.
- Collapsed the lengthy chart explanation into a closed `<details>` section by default.
- Added dual chart axes and unresolved bars, then pinned both axes so they stay visible while only the plot scrolls horizontally, with documentation and tests.
- Moved the headline unresolved/change count cards above the chart and required both axes to remain visible, with tests.
- Visually emphasized the unresolved series over the new/completed activity series, with tests.

## 2026-09-04
- Combined the daily unresolved line, new/completed activity lines, and bars into one overlay chart with per-point data labels, with tests.

## 2026-09-03
- Displayed all tracker timestamps in Eastern time with a single page-wide note instead of a per-row timezone suffix, with tests.
- Omitted unrecorded dates from the daily chart axis instead of showing gaps, with tests.
- Iterated the daily chart from combined unresolved totals + activity bars, to new/completed rendered as lines, to a dual chart view with labels for every known series value, with tests at each step.

## 2026-09-01
- Switched the trend chart to plot the latest daily ticket count per calendar day (evenly spaced by day) instead of every raw snapshot, with tests.

## 2026-08-31
- Made the trend chart time-aware, spacing points by real elapsed time (#61).
- Marked missing trend data explicitly instead of implying a zero reading.
- Switched to ordinal day spacing for the trend chart and labeled the latest trend timestamp.
- Showed exact requester ticket-load counts instead of rounded buckets (#62).

## 2026-08-29
- Added an adaptive collection schedule (hourly on weekday days, less frequent nights/weekends) with status labels, exposed in the protected diagnostic endpoint.
- Added automatic hourly collection triggered by page load, gated server-wide to avoid duplicate pulls.
