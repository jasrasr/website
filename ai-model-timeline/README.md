# Frontier AI Model Release Timeline

**[Open the live AI Model Timeline on jasr.me](https://jasr.me/ai-model-timeline/)**

Live path: `/ai-model-timeline/` when deployed from `jasrasr/website`.

## Why this project exists
Earlier AI-generated infographic images introduced model-name, date, duplication and box-size errors. This project fixes that by producing both a release table and a scalable SVG graphic from the canonical datasets `data/models.json` and `data/milestones.json`.

## Current release — v2.10.2 (December 28, 2026)

- **250 models**, **18 milestones**, **4 tracked years (2023–2026)**, and **10 providers**.
- Model access at release: 237 public, 9 restricted, 4 mixed. 24 documented initial preview/beta launches (overlap with access counts); 18 dated positive availability observations.
- Full-width permanent SVG/PNG now include every model and milestone, with gold milestone stars and green confirmed-availability asterisks. SVG source links are clickable; PNG is static.
- All 63 formerly month-only model records now have first-party-supported dates; five month/year assignments were corrected. See [historical-date audit](docs/historical-date-audit-2026-12-28.md) for exact evidence, qualifications and outstanding candidates.
- [Changelog](CHANGELOG.md) · [Maintainer handoff](.ai/HANDOFF.md) · [Live timeline](https://jasr.me/ai-model-timeline/).

These counts describe this release, not an exhaustive census. The live dashboard calculates its counts directly from the current datasets.

## Project rules
- One record per distinct named model; unique immutable `id`, provider, model, release_date, status, access, primary source URL and date precision.
- Date precision is explicit: `YYYY-MM-DD` for day, `YYYY-MM` for month. Never invent the first day of a month.
- UI modes, default recommendations, organization settings, effort levels and pricing presets are not model releases.
- Different access tiers of the same underlying model can be annotated on one record (for example Fable/Mythos).
- A later general-availability or open-weight launch is an *access-status event*, not a duplicate model row.
- Optional `initial_release_stage: "preview"` records a documented preview at initial release. It is historical, not a claim that the model is still in preview. Only explicit evidence should populate this field; missing fields are not assumed to be general availability. The overall status cards count all recorded models and milestones independently of timeline filters. Access counts partition the model inventory, while preview launches can overlap the access and release-status counts.
- Optional `availability_observation` records the latest evidence of continued availability separately from release and access classifications: `status`, ISO day `checked_on`, `channel`, optional `plan` and `mode` (for mode-specific evidence), `scope` (account or provider), and `evidence`. The live timeline, release table, on-demand exports, and published graphics from v2.10.1 onward mark dated available observations with a green asterisk. No mark means no positive confirmation is recorded, not that a model is retired. Account evidence is not universal access; the marker is an as-of observation, not a live service check. An optional `documented_manual_chat_plans` list records provider-documented plan requirements; a negative account observation (e.g., a locked picker option) is not a retirement claim. Older permanent archived graphics remain unchanged; new archives preserve the dated observations at publication.
- Provider catalog links are primary links but may not prove each exact model/date. They are labeled `provider_catalog`; direct release articles are labeled `model_announcement`.

## Historical baseline inventory
v1.0.0 (2026-11-23) is a 122-record initial inventory from nine providers. 23 records link directly to model announcements; 99 link to broader first-party catalogs that still warrant per-model source verification. Therefore v1.0.0 is a reproducible **baseline**, not a claim that 122 exact dates were independently corroborated.

## Source of truth / renderer
- `data/models.json`: current canonical model dataset.
- `data/milestones.json`: separate named platform milestone dataset.
- `assets/js/render-core.js`: shared pure SVG renderer. `assets/js/timeline.js`: table and browser exports; all use the same model and milestone entries.
- `index.php`: read-only UI and version footer.
- `archive/manifest.json`: historical graphic release index, with separate `project_version` and `latest_graphic_version`.
- `archive/vX.Y.Z/`: immutable release graphic and its exact matching data snapshot.

## Permanent latest-image and historical permalinks

Both links show the latest published graphic.

- **PNG** [https://jasr.me/ai-model-timeline/latest.png](https://jasr.me/ai-model-timeline/latest.png)
- **SVG** [https://jasr.me/ai-model-timeline/latest.svg](https://jasr.me/ai-model-timeline/latest.svg)
- **Example immutable release:** [https://jasr.me/ai-model-timeline/archive/v2.1.0/ai-model-timeline-v2.1.0-2026-12-14.svg](https://jasr.me/ai-model-timeline/archive/v2.1.0/ai-model-timeline-v2.1.0-2026-12-14.svg)

Each graphic release copies the archived SVG and renders a full-size PNG. Apache requests revalidation for both URLs.

The unique version-and-date filenames in `archive/vX.Y.Z/` are immutable: use them for historical articles, citations and reproducibility. A permalink to the selected archived graphic appears under the historical-download picker. The regular export buttons still download SVG/PNG reflecting interactive filters; these **filtered on-demand downloads are not published archive images**.

Historical full-width PNGs are generated in the browser. Only the full-width latest PNG is hosted directly; derived and slice archives retain their own published PNG files. Starting with v2.10.2, the full archive includes both datasets, all milestone stars and direct SVG source links. Earlier full archives are intentionally model-only and remain byte-for-byte unchanged.

### Publishing a new graphic

Install the release renderer with `npm ci`. Run `node scripts/new-release.cjs --version X.Y.Z --reason "..." --changes "..."`, then `node scripts/validate.cjs` and `node scripts/test-permalinks.cjs`. Commit the updated `latest.svg`, `latest.png`, `data/latest-images.sha256`, new `archive/vX.Y.Z` files, manifest and changelog **together**. Never edit an older archived SVG.

## Archive / naming
- `ai-model-timeline-vX.Y.Z-YYYY-MM-DD.svg`
- `ai-model-timeline-vX.Y.Z-YYYY-MM-DD.png` (PNG is available through browser export)
- `models-vX.Y.Z-YYYY-MM-DD.json`

The archived SVG must be generated from its snapshot and the same renderer before release. Older releases must **never** be overwritten after merge. UI-only versions advance `project_version` without changing the latest `graphic_version`. The release command creates a new archived graphic when rendered SVG bytes change, including milestone changes and source URL changes in linked graphics (or when explicitly forced). Non-rendered metadata-only changes remain project-only. From v2.10.2 the immutable JSON snapshot contains both `models` and `milestones`; earlier snapshots have only models. Every project release updates `CHANGELOG.md`.

## Release requirements
Before publishing:
1. Validate JSON and reject repeated IDs / repeated provider-model combinations.
2. Check that the SVG has one capsule per model, one gold star per milestone, and that labels, dates and links originate from the snapshot.
3. Confirm the on-page table and SVG are both rendered from the same canonical datasets.
4. Verify sources and release dates, recording unresolved source gaps.
5. Record the version, date, filenames, reason, model changes and correction list in `CHANGELOG.md`.
6. Commit both the immutable SVG and JSON snapshot, then update `archive/manifest.json`.

## Safety / hosting
No database, login, writable server storage, API token, AI API or scheduled web crawler is required. The project is read-only and compatible with a basic PHP/static hosting plan. The user's existing weekly AI release check can provide candidate changes for manual review; do not automatically add unverified models to the canonical dataset.

## Two independent versions

- `project_version`: increments for site UI, functionality, metadata, or model updates.
- `graphic_version` and `graphic_created`: identify the immutable historical graphic currently displayed and exported.
- `models_updated`: date on which model metadata was last changed; it does not rename the graphic.
- A v1.0.2 website can legitimately display and download v1.0.0 of the graphic.
- The newest archived graphic comes from `archive/manifest.json`, not a derived project-version path.
- The renderer now automatically extends the timeline when future years are added.

## Publishing future releases (one command)

Run from `ai-model-timeline/` with Node.js:

```sh
node scripts/new-release.cjs --version 1.0.3 --reason "Improve mobile table layout" --changes "Better header spacing"
node scripts/validate.cjs
for test in scripts/test-*.cjs; do node "$test" || exit 1; done
node scripts/build-views.cjs
node scripts/build-slices.cjs
```

The release command computes SHA-256 of the candidate SVG rendered from the current model and milestone data using the prior graphic's embedded version/date:

1. **Same SVG hash:** update the project version and changelog only; retain the existing graphic, date, filename, and archive.
2. **Different SVG hash:** make an immutable new SVG and matching JSON snapshot named with the new project version and creation date; update `graphic_version`, `graphic_created`, the manifest, and the changelog.
3. **Source URL / verification metadata edits:** a changed linked source URL alters SVG bytes and triggers a new archive; notes and other non-rendered metadata do not.
4. **Unreleased visible model or SVG style changes:** CI rejects the mismatch until the release command archives a new graphic.

Do not edit the `archive/` contents of an existing version. Before committing, run `node scripts/validate.cjs` and check for `PASS`. The GitHub Actions integrity workflow runs that check on pull requests.

Archived exports use the **graphic's** version and creation date. The project can evolve independently while previously created graphics remain historically accurate.

## Download current and archived graphics

The top Download current SVG and Download current PNG buttons export the full-width timeline with the selected years and providers. The filename includes the project version and update date. The historical graphic selector downloads their original archived SVG or convert that SVG to PNG in the browser. Historical filenames retain the graphic version and original creation date.

## Permanent monitoring source registry

- `data/sources.json`: source IDs, provider, first-party or discovery tier, category, priority, URL, and enabled flag.
- `data/source-checks.json`: last successful check times, content SHA-256 hashes and HTTP cache headers. Initially empty; no check is claimed before an actual successful fetch.
- `scripts/check-sources.cjs`: opt-in read-only source fetcher, with optional local state persistence.
- `scripts/test-source-check.cjs`: offline tests; run automatically in GitHub Actions.

From the project directory:

```sh
node scripts/check-sources.cjs --limit 5                 # sample official sources, print results only
node scripts/check-sources.cjs --write                   # check all official sources and save last checked state
node scripts/check-sources.cjs --write --include-secondary --report source-report.json
node scripts/test-source-check.cjs                       # offline tests
```

First successful check for a URL is `baseline`. After saving the state, subsequent checks report `unchanged` or `changed`. Error results preserve the last successful fingerprint, and the process exits nonzero if any sources fail. A page change is **not proof** of a new model; a person or AI must inspect the actual first-party model announcement and deduplicate against `models.json`.

No crawler schedule or auto-publishing is added. The existing AI Model Release Check runs every Monday at 8:00 AM Eastern (America/New_York) and explicitly covers OpenAI, Anthropic, Google DeepMind/Gemini, xAI/Grok, Meta, Mistral, DeepSeek, Microsoft AI/MAI, Moonshot AI/Kimi and Z.ai/GLM. It can reuse the registry; the checker never writes to `models.json`, `archive/`, or the historical graphic. URL availability may change, so failed or redirected sources require inspection before being trusted. Do not commit an external report containing unexpected data without reviewing it.

## Graphic v1.1.0 — 2026-11-29

At v1.1.0 the canonical inventory contained **125** named model records. The three newly included OpenAI entries are GPT-6 Cyber, GPT-Image-2.6 Sunburst, and GPT-Image-2.6 Flare, with links to the official announcement/API changelog. Archived v1.0.0 (122 records) remains available for historical comparison. Project and graphic version both advance to 1.1.0; new SVG and data snapshot archived at `archive/v1.1.0/`.

## Graphic v1.2.0 — 2026-11-29

Reconciled unmerged PR #204 into current main without importing its conflicting archive: **127 distinct models**. Added GPT-5.5 Cyber (May 7, 2026 initial limited preview) and GPT-5.6 Cyber (August 10, 2026 announcement). GPT-6 Cyber was already included; GPT-Image-2.6 Sunburst and Flare remain present. All previous graphics and snapshots are retained; new graphic and dataset archived in `archive/v1.2.0/`.

## Historical model expansion v2.0.0 (2026-11-29)

At that historical release the timeline included **194** named records following a more inclusive policy: separately released model sizes and named specializations (mini, nano, coding, vision, image, audio, embedding, reasoning, open weight) are included, while aliases, entitlement tiers and duplicate API checkpoints are excluded. This release backfilled **67** documented historical records. Each record includes a source URL and explicit date precision; see `CHANGELOG.md` for the full record-by-record evidence list. This remains an evolving inventory, not an exhaustive independently verified count. Previous versions and their original graphics are immutable.

## Source links and platform visibility — project v2.0.1

Every model name in the release table is now a link to that row's stored `source_url`, with descriptive labels for model announcements, official model repositories, and broader provider catalogs. The live SVG adds links on each model capsule. Since v2.10.2 newly published full-width SVGs also include these links; earlier immutable archives remain unchanged. Links are `https` URLs opened in a new tab.

At v2.0.1 the new platform Show/Hide controls covered the then-nine providers and 194 models. Today the controls independently filter all tracked providers and years in **both the table and live timeline**. The number above the graphic reports visible releases and milestones against the current total; current SVG/PNG downloads reflect the visibility choices. Archived downloads remain the original unmodified graphics. The table's header sorting still works on the visible records.

Source links are **not automatically verified to be model-specific**: when a record only cites a provider's general catalog or changelog, the interface labels it `Provider documentation` rather than promising that the page independently proves the model release. Improving these links to direct release announcements remains a separate source-audit task.

## Unified filters and compact historical downloads — v2.0.2

The **Hide/Show year** and **Hide/Show platform** controls both filter the interactive SVG *and* the sortable release table. The displayed count reflects the intersection of enabled years and platforms, and current SVG/PNG downloads contain only the selected subset. Historical graphics and their snapshots remain immutable, unaffected by live filters.

The table is now three columns (date, provider, linked model). At that release, all records shared `status: released`, so the Status column was removed; Access remains in the underlying data, with `restricted` and `mixed` visible as labels beside the relevant model names. Both values remain stored for future data analysis.

In **Historical graphics**, choose a version and a file format (SVG, PNG, JSON), then use the single Download button. PNG conversion happens in the browser from the selected archived SVG; JSON downloads retrieve the original snapshot. Previously published archives are not rewritten. This is a project-only update, so no new versioned graphic was created.

## Claude Duet milestone verification (2026-12-14)

Claude Duet is an Anthropic proactive AI agent application, **not** a separate foundation-model release. It uses Claude Opus 5.5. Two distinct product milestones appear in `data/milestones.json`: research preview announced October 21, 2026 (https://claude.com/resources/articles/claude-duet), and general availability announced December 10, 2026 (https://claude.com/changelog/claude-duet-out-of-research-preview). Both are displayed as clickable platform milestones, without increasing the model count or rewriting prior graphics. Google’s older Duet AI product (2023; later rebranded Gemini for Workspace) is a different product and not part of these Anthropic entries.


## Three synchronized visual layouts (introduced in project v2.3.0)

**Current v2.10.2 graphics:** the full reference and complete stacked views contain all 250 models and 18 milestones; the curated highlights contain 55 models and 13 milestones. All are generated from the same canonical datasets.

The sizes and counts below describe the original v2.3.0 publication, retained for historical reference:

| View | Entries | Size | Viewer | Stable SVG | Stable PNG |
|---|---:|---|---|---|---|
| Full Reference | 206 models + 12 milestones (interactive) | existing wide | `index.php` | `latest.svg` | `latest.png` |
| Complete Stacked | 206 models + 12 milestones | 3110 × 3247 | `compact/` | `compact/latest.svg` | `compact/latest.png` |
| Major Highlights | 41 selected models + 11 milestones | 2190 × 2512 | `highlights/` | `highlights/latest.svg` | `highlights/latest.png` |

The stacked layout uses a fixed total width, one separate panel per year, four quarter columns, and quarter-local vertical wrapping within provider lanes. Both layouts use **clickable official-source links** in the SVG. The curated highlights are explicitly listed in `data/highlights.json` by stable model/milestone ID with a human-reviewable rationale. This is an editorial selection, not an objective ranking or claim of verified superiority. To change an inclusion, edit its ID in that file; never copy the model into a second dataset.

Stable latest links, suitable for blog embeds once deployed:

- [https://jasr.me/ai-model-timeline/compact/latest.svg](https://jasr.me/ai-model-timeline/compact/latest.svg)
- [https://jasr.me/ai-model-timeline/compact/latest.png](https://jasr.me/ai-model-timeline/compact/latest.png)
- [https://jasr.me/ai-model-timeline/highlights/latest.svg](https://jasr.me/ai-model-timeline/highlights/latest.svg)
- [https://jasr.me/ai-model-timeline/highlights/latest.png](https://jasr.me/ai-model-timeline/highlights/latest.png)

Each view also has an immutable versioned archive (example: `compact/archive/v2.3.0/ai-model-timeline-compact-v2.3.0-2026-12-17.svg`). See `data/view-manifest.json` for current view versions and archive URLs. **Do not mutate existing archival SVG/PNG files.** The PNG files are generated from the canonical variant SVG using `@resvg/resvg-js`. The images must be committed/deployed together; they are not dynamically regenerated by Hostinger.

### Regeneration and tests

From `ai-model-timeline/`:

```sh
npm ci
node scripts/test-variants.cjs
node scripts/build-views.cjs          # validation-only, refuses stale outputs
node scripts/build-views.cjs --write  # only when source data/selection changed or PNGs are missing
```

The normal `scripts/new-release.cjs` command now also calls `build-views.cjs --write` after updating the main model data. If models or milestones change in a way that alters either layout, a new versioned archive is created and its stable latest aliases are refreshed; otherwise they stay byte-identical. New graphic releases still use the main project's version and release date. This avoids manual images falling behind the data.

Historical outputs are immutable; the existing full archive remains separate. When changing the editorial highlights list, run the view builder and commit the generated images, view manifest, and selection file in the same PR. The integrity workflow checks both SVGs, counts, versions, source links, width limits, and PNG matches.


## Historical Z.ai GLM and Meta Muse Glimmer backfill — v2.4.0

Z.ai (formerly Zhipu AI) is the tenth tracked provider, reflecting its substantial open-weight coding, reasoning, and agentic model lineage. The initial official-source historical backfill includes GLM-4.5, GLM-4.5-Air, GLM-4.6, GLM-4.7, GLM-5, GLM-5.1, GLM-5.2, GLM-5.3, GLM-5.3-Flash, and GLM-5.4. All records have dated first-party release announcements on `z.ai/blog`. This is a documented first batch, not a claim that every legacy GLM variant has been exhaustively covered.

Meta **Muse Glimmer 1.5**, announced December 18, 2026, is recorded as a distinct, open-weight, 30B locally deployable multimodal coding/agentic *model* under Meta, not a platform milestone. Source: `https://research.meta.ai/blog/muse-glimmer-1-5`. The existing milestone count remains unchanged.

The new models and curated highlights automatically flow to the wide, stacked, and highlights versions through `scripts/new-release.cjs`. The release process creates a fresh immutable full SVG/data snapshot when its bytes change, and independently refreshes each affected derived SVG/PNG archive and stable alias. Update manifest metadata and the dated changelog. Existing historical archive folders must remain byte-for-byte unchanged.



## Individual year and provider images

The **Year and Provider Images** page at `/ai-model-timeline/slices/` lets a visitor select either a calendar year or one of the ten model providers. Each selection shows a full-size source-linked SVG preview and four direct links: latest SVG, latest PNG, archived SVG and archived PNG. It includes **all recorded models and platform milestones** matching that selection, rather than an editorial highlights subset. Dates preserve their documented YYYY-MM or YYYY-MM-DD precision.

The first publication generates four year-specific images (2023, 2024, 2025 and 2026) and ten provider-specific images, with stable URLs including:

- `/ai-model-timeline/slices/year/2026/latest.svg`
- `/ai-model-timeline/slices/year/2026/latest.png`
- `/ai-model-timeline/slices/provider/openai/latest.svg`
- `/ai-model-timeline/slices/provider/z-ai/latest.png`

Each has immutable historical URLs such as `slices/year/2026/archive/v2.6.0/ai-model-timeline-year-2026-v2.6.0-2026-12-19.svg` and the matching PNG. Source-of-truth metadata and all slug mappings live in `data/slice-manifest.json`. Provider slugs are stable, lowercase ASCII (nonalphanumeric runs become hyphens). Logos, provider colors, click-through source links, star milestones, and chronological quarter groupings use the shared SVG renderer. Year exports use compact-style provider lanes; provider exports use narrower quarter panels with the years stacked vertically.

Rebuilds happen as part of each `scripts/new-release.cjs` run, which executes `scripts/build-slices.cjs --write` after the other image modes. Each slice is compared independently with its last published image; **only affected slices** receive a new versioned archive and changed latest files. Previous archives remain untouched. Production and historical PNGs are generated at publish time with resvg; no writable web host or credentials are required at runtime.

To verify the published set, from `ai-model-timeline` run:

```sh
node scripts/build-slices.cjs
node scripts/test-slices.cjs
```

To initialize or publish changed slices, after `npm ci`:

```sh
node scripts/build-slices.cjs --write --version=2.6.0 --date=2026-12-19
```

Only commit the generated files and manifests after all validation passes. Always increase the version for image-content changes; never overwrite an existing version/date archive.

