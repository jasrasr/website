<!--
File Name: volleyball/README.md
Author: Jason Lamb (with help from ChatGPT)
Description: Public Volleyball dashboard deployment and mirror maintenance.
Revision: 1.0.1
Created Date: 2026-12-31
Modified Date: 2026-12-31
Changelog: Rev 1.0.1 - Remove featured-team styling and explain Elo. Rev 1.0.0 - Mirror the public dashboard v0.1.2.
-->
# Volleyball League Dashboard

Deployment target: [jasr.me/github/volleyball/](https://jasr.me/github/volleyball/).

Source of truth: [jasrasr/Volleyball](https://github.com/jasrasr/Volleyball).
This folder contains the generated, read-only public dashboard from
`deploy/volleyball/`. Its JavaScript and JSON use relative paths, so it may
also be copied manually to [jasr.me/volleyball/](https://jasr.me/volleyball/).

## Updating

Make changes and review results in the source repository first. Run its
public build and tests, then use its `scripts/sync-website.mjs` to copy
the five public files into a clean website checkout. Review and merge a
website pull request to publish using the existing Hostinger sync.
Do not upload the local editor, draft storage, private contacts or raw rosters.
There is no new webhook, database or server-side authentication in this mirror.

After deployment, check the version in the footer, switch divisions, select a
team forecast, open schedule/results, and confirm there are no editing controls.
The schedule and championship bracket remain pending.

## Changelog

- 0.1.3 · 2026-12-31 — Equal presentation for all teams; added Elo explanation.

- 0.1.2 · 2026-12-31 — Initial public-only mirror.
