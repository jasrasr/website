<!--
File Name     : TODO.md
Author        : Jason Lamb (with help from ChatGPT)
Description   : Verified follow-up work for the Freshservice dashboard and review tool.
Revision      : 1.1.0
Created Date  : 2026-10-20
Modified Date : 2026-12-18
Changelog     :
  Rev 1.0.0 - Captured documented review limits and follow-up work.
  Rev 1.1.0 - Noted pending switch to event-timestamp counts.
-->
# Freshservice Tracker TODO

## Pending confirmation (do not start until the owner confirms the chart visually)

- [ ] **Switch to event timestamps for exact counts.** Rev 1.12.0 records event-date New and Resolved/Closed (`eventActivity`, dotted lines with hollow markers) beside the original snapshot-diff counts. After the owner compares both on the live chart and confirms the event-date numbers are right: make them the primary New / Resolved/Closed series and in the Activity cards and Trend analysis totals; remove or demote the snapshot-diff series (keep `activity` in stored snapshots so history stays readable); update the "About this chart" text, README and CHANGELOG; retire the comparison toggles. Open points to settle then: whether tickets reassigned away from the agent should count, whether "New" should include tickets created already-resolved, and history before 1.12.0 has no event data (blank, not zero).

## Documented limitation

- [ ] Partition large ticket histories by date in the private review collector. `review/README.md` says histories at or above the 10,000-result ceiling currently fail visibly; preserve that failure behavior until complete pagination is verified.
- [ ] Design bounded review batches or resumable progress for large queues. `review/README.md` notes that sequential AI requests can exceed shared-host request timeouts; do not show partial queues as complete.

## Code-informed improvement

- [ ] Add a regression case for collector coverage at the result ceiling and interrupted batches in `tests/` before changing the review collector.
