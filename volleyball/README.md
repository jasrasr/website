<!--
File Name: volleyball/README.md
Author: Jason Lamb (with help from ChatGPT)
Description: Public Volleyball dashboard deployment and mirror maintenance.
Revision: 1.0.2
Created Date: 2026-12-31
Modified Date: 2026-12-31
Changelog: Rev 1.0.2 - Add dashboard column guide. Rev 1.0.1 - Remove featured-team styling and explain Elo. Rev 1.0.0 - Mirror the public dashboard v0.1.2.
-->
# Volleyball League Dashboard

Deployment target: [jasr.me/github/volleyball/](https://jasr.me/github/volleyball/).

Source of truth: [jasrasr/Volleyball](https://github.com/jasrasr/Volleyball).
This folder contains the generated, read-only public dashboard from
`deploy/volleyball/`. Its JavaScript and JSON use relative paths, so it may
also be copied manually to [jasr.me/volleyball/](https://jasr.me/volleyball/).

## Dashboard column guide

### Standings and forecasts

| Column | Subtitle | Meaning |
|---|---|---|
| Rank | Division position | Official position by regular-season game winning percentage. Equal percentages share a rank until tiebreakers are confirmed. |
| Team | Number & name | League team number and team name. |
| GP | Games played | Completed regular-season individual games, W + L. |
| W | Games won | Number of regular-season individual games won. |
| L | Games lost | Number of regular-season individual games lost. |
| Win % | Win rate | W / GP × 100; undefined before any games are played. |
| Elo | Strength rating | Forecast-only team strength rating, starting at 1,500. Updated according to results relative to expected performance; never used for official standings. |
| Playoff | Qualify chance | Estimated probability of finishing in the qualifying half of the division; 50% neutral baseline before results and schedule. |

A dash means a value is unavailable. Forecasts are estimates, not official standings.

### Schedule & results

| Column | Subtitle | Meaning |
|---|---|---|
| Date | Game night | Date and scheduled start time. |
| Teams | Opponents | Home and away teams playing the fixture. |
| Phase | Season stage | Regular season, semifinal or final. |
| Status | Fixture state | Scheduled, completed, postponed or cancelled. |
| Results | Game scores | Individual game scores in home–away order. A dash means no recorded scores. |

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

- 0.1.4 · 2026-12-31 — Add compact column subtitles and a reference guide.

- 0.1.3 · 2026-12-31 — Equal presentation for all teams; added Elo explanation.

- 0.1.2 · 2026-12-31 — Initial public-only mirror.
