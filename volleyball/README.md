<!--
File Name: volleyball/README.md
Author: Jason Lamb (with help from ChatGPT)
Description: Standalone Volleyball dashboard link and column reference.
Revision: 1.0.3
Created Date: 2026-12-31
Modified Date: 2026-12-31
Changelog: Rev 1.0.3 - Retire the duplicate public mirror and point to the standalone site. Rev 1.0.2 - Add dashboard column guide. Rev 1.0.1 - Remove featured-team styling and explain Elo. Rev 1.0.0 - Mirror the public dashboard v0.1.2.
-->
# Volleyball League Dashboard

Public dashboard: [jasr.me/volleyball/](https://jasr.me/volleyball/).

Source and upload-ready files: [jasrasr/Volleyball](https://github.com/jasrasr/Volleyball).
This folder contains only project-directory metadata, this reference, and a
redirect for the former /github/volleyball/ URL. The application and public
season data are maintained exclusively in the standalone repository.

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

Build and test the public bundle in the standalone Volleyball repository,
then manually upload its `deploy/volleyball/` contents to the standalone
Hostinger directory. Do not mirror application assets in this repository.

## Changelog

- 2026-12-31 — Retired duplicate mirror; the catalogue and legacy URL point to the standalone site.

- 0.1.4 · 2026-12-31 — Add compact column subtitles and a reference guide.

- 0.1.3 · 2026-12-31 — Equal presentation for all teams; added Elo explanation.

- 0.1.2 · 2026-12-31 — Initial public-only mirror.
