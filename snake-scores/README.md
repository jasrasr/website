<!--
File Name: README.md
Author: Jason Lamb (with help from ChatGPT)
Description: Contribution Snake global high scores
Revision: 1.0.0
Created Date: 2026-12-15
Modified Date: 2026-12-15
Changelog: 1.0.0 Initial opt-in top ten.
-->
# Contribution Snake scores

Version 1.0.0 · Updated 2026-12-15

GET returns the ten highest player-submitted scores. POST accepts JSON from https://jasrasr.github.io with uppercase name (1–3 letters), integer score and level, and a UUID id. The server assigns UTC submission time. No accounts or verified gameplay. One new submission per address per minute. Rate limiting uses a daily address digest, pruned on subsequent writes.

Keep storage writable by PHP and inaccessible over HTTP. The framework creates scores.json and its lock on first post. Preserve both across syncs. No secrets or configuration required.

## Validation

Use a local PHP server with the website root. Check that GET returns a scores array, invalid initials return 422, a valid POST survives GET, an identical ID does not duplicate, and another ID within one minute returns 429. On Hostinger verify storage/.placeholder is denied. To roll back revert the endpoint commit and retain the runtime files privately.

## Changelog

1.0.0 added an opt-in global top ten with atomic writes.
