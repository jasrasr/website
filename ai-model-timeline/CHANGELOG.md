# AI Model Timeline — Graphic and project changelog

## [2.2.4] — 2026-12-16 (graphic release)

**Why:** Compact model spacing across timeline formats

**Changes:** Size each label independently with shared Arial Bold metrics and 6 px gaps within each quarter across HTML, SVG and PNG.

**Graphic:** New archive `archive/v2.2.4/ai-model-timeline-v2.2.4-2026-12-16.svg`

## [2.2.3] — 2026-12-15 (project-only; graphic archive unchanged)

**Why:** Record the significant OpenAI Skydive computer-use platform launch for Mac.

**Changes:** Add a clickable OpenAI platform milestone dated December 14, 2026 for Skydive's ChatGPT macOS launch. Source: https://openai.com/index/meet-skydive/ . Initial rollout to eligible Pro users outside the EEA, UK and Switzerland, and Business Premium worldwide; not a distinct foundation model. Preserve 206 model records and historic graphic v2.2.0.

## [2.2.2] — 2026-12-14 (project-only; graphic archive unchanged)

**Why:** Add missing Anthropic Claude Duet platform milestones, without counting Duet as a standalone AI model.

**Changes:**
- **October 21, 2026:** Claude Duet launched in research preview (waitlist). Official announcement: https://claude.com/resources/articles/claude-duet
- **December 10, 2026:** Claude Duet exited research preview / broader availability. Official changelog: https://claude.com/changelog/claude-duet-out-of-research-preview
- Added two source-linked Anthropic stars to `data/milestones.json`. The live timeline and release table already load milestones from that file.
- Maintained **206 named model records** and did not modify the latest **v2.2.0** archived graphic, `latest.svg`, or `latest.png`.

## [2.2.1] — 2026-12-14 (project-only; graphic unchanged)

**Why:** Prevent milestone titles from overlapping neighboring entries

**Changes:** Reserve space for the star and wrap long milestone titles across two smaller lines in the interactive timeline and filtered exports.

**Graphic:** Reused `archive/v2.2.0/ai-model-timeline-v2.2.0-2026-12-14.svg`; no new graphic generated

## [2.2.0] — 2026-12-14 (graphic release)

**Why:** Keep embedded timeline images current with the 206 recorded models.

**Changes:** Publish latest.png alongside latest.svg and verify the paired images on each graphic release.

**Graphic:** New archive `archive/v2.2.0/ai-model-timeline-v2.2.0-2026-12-14.svg`

## [2.1.0] — 2026-12-14 (graphic release and permalink support)

- Published the two already-recorded Gemini 4 Live models from project v2.0.6, bringing the latest immutable archive from **195 to 197 model capsules**.
- Added `latest.svg` as a stable public image URL that always mirrors the most recent published versioned SVG, without relying on the project version number.
- Updated the release command to refresh `latest.svg` on actual graphic releases, while retaining previous URL and bytes for project-only updates.
- Added cache revalidation headers for `latest.svg` on Apache hosts.
- Exposed a direct link for the selected historical version in the site UI; preserved all earlier version/date URLs.
- Enforced permalink-to-archive content matching and unique historical URLs in validation and GitHub Actions.
- No permanent PNG file is committed; PNG remains a browser-converted on-demand download.

**Stable URL:** `https://jasr.me/ai-model-timeline/latest.svg`

**Immutable release:** `archive/v2.1.0/ai-model-timeline-v2.1.0-2026-12-14.svg`

## [2.0.6] — 2026-12-03 (project-only; graphic unchanged)

**Why:** Add Genie 4 platform milestone

**Changes:** Display Google DeepMind's Genie 4 world-generation milestone in the canonical timeline and release table.

**Graphic:** Reused `archive/v2.0.5/ai-model-timeline-v2.0.5-2026-12-03.svg`; no new graphic generated

## [2.0.5] — 2026-12-03 (graphic release)

**Why:** Split Claude Fable and Mythos 5.2 records

**Changes:** Represent Claude Fable 5.2 and Claude Mythos 5.2 as separate named Anthropic models instead of one combined record.

**Graphic:** New archive `archive/v2.0.5/ai-model-timeline-v2.0.5-2026-12-03.svg`

## [2.0.4] — 2026-12-03 (graphic release)

**Why:** Separate platform guide lines from model boxes

**Changes:** Move horizontal platform lines below the model capsules and lower release dates to prevent visual overlap.

**Graphic:** New archive `archive/v2.0.4/ai-model-timeline-v2.0.4-2026-12-03.svg`

## [2.0.3] — 2026-12-03 (graphic release)

**Why:** Align platform guide lines with model capsule borders

**Changes:** Move horizontal platform lines to the bottom edge of each model capsule so they do not cross model labels.

**Graphic:** New archive `archive/v2.0.3/ai-model-timeline-v2.0.3-2026-12-03.svg`

## [2.0.2] — 2026-11-29 (UI-only; graphic archive unchanged)

- Unified year and platform visibility: each filter now changes both the current SVG graphic and release table, their visible model count, and current graphic exports.
- Simplified the mobile release table to three sortable columns: release date, platform, and linked model name.
- Removed the redundant Status column (all 194 records are released) and the wide Access column; important restricted/mixed access is retained as a label beside affected models.
- Replaced four historical graphic cards and individual links with one version dropdown, one format dropdown (SVG, PNG, JSON), and one Download button. Archived files remain unchanged and are retrieved on demand.
- Improved small-screen table and archive selector styling; historical version descriptions update when selected.
- Project v2.0.2 only; archived graphic v2.0.0 and the 194 model records are preserved.

## [2.0.1] — 2026-11-29 (UI-only; graphic archive unchanged)

- Linked model names in the release table to their existing `source_url` references and distinguished announcements, official model repositories, and broader provider documentation.
- Made model capsules in the **current interactive graphic** clickable to open the cited source URL in a new tab. Immutable archived graphics remain unchanged.
- Added per-platform Show/Hide controls that filter the **live graphic and release table together**; existing year filters and header sorting remain available.
- Updated visible count to show currently displayed models out of the 194 canonical records; filtered current SVG/PNG exports reflect the selected platforms/years.
- Advanced project v2.0.1 without generating or renaming graphic v2.0.0.

## [2.0.0] — 2026-11-29 (historical coverage expansion; graphic release)

**Why:** Broaden the timeline beyond selected flagship models to separately released small, coding, reasoning, vision, audio, embedding, and open-weight variants.

**Added:** 67 unique records, from 127 to **194**.

**By provider:** OpenAI: 12; Anthropic: 5; Google DeepMind: 7; xAI: 5; Meta: 13; Mistral: 16; DeepSeek: 4; Microsoft AI / MAI: 2; Moonshot AI / Kimi: 3.

**All added models and first-party evidence:**

- OpenAI — **GPT-4 Turbo** (2023-11-06; general): https://openai.com/index/new-models-and-developer-products-announced-at-devday/
- OpenAI — **GPT-4o mini** (2024-07-18; small): https://openai.com/index/gpt-4o-mini-advancing-cost-efficient-intelligence/
- OpenAI — **o1-mini** (2024-09-12; reasoning): https://help.openai.com/en/articles/9624314-model-release-notes
- OpenAI — **o3-mini** (2025-01-31; reasoning): https://openai.com/index/openai-o3-mini/
- OpenAI — **GPT-4.1 mini** (2025-04-14; small): https://openai.com/index/gpt-4-1/
- OpenAI — **GPT-4.1 nano** (2025-04-14; small): https://openai.com/index/gpt-4-1/
- OpenAI — **o4-mini** (2025-04-16; reasoning): https://openai.com/index/introducing-o3-and-o4-mini/
- OpenAI — **GPT-Image-1** (2025-04; image): https://developers.openai.com/api/docs/changelog
- OpenAI — **o3-pro** (2025-06-10; reasoning): https://openai.com/index/introducing-o3-and-o4-mini/
- OpenAI — **GPT-5 mini** (2025-08-07; small): https://openai.com/index/introducing-gpt-5-for-developers/
- OpenAI — **GPT-5 nano** (2025-08-07; small): https://openai.com/index/introducing-gpt-5-for-developers/
- OpenAI — **GPT-5 pro** (2025-08-07; reasoning): https://openai.com/index/introducing-gpt-5/
- Anthropic — **Claude 2** (2023-07-11; general): https://www.anthropic.com/news/claude-2
- Anthropic — **Claude 2.1** (2023-11-21; general): https://www.anthropic.com/news/claude-2-1
- Anthropic — **Claude 3 Sonnet** (2024-03-04; general): https://www.anthropic.com/news/claude-3-family
- Anthropic — **Claude 3 Haiku** (2024-03; small): https://www.anthropic.com/news/claude-3-family
- Anthropic — **Claude 3.5 Haiku** (2024-10-22; small): https://www.anthropic.com/news/3-5-models-and-computer-use
- Google DeepMind — **Gemini 1.0 Pro** (2023-12-06; general): https://blog.google/innovation-and-ai/technology/ai/google-gemini-ai/
- Google DeepMind — **Gemini 1.0 Nano** (2023-12-06; small): https://blog.google/innovation-and-ai/technology/ai/google-gemini-ai/
- Google DeepMind — **Gemini 2.0 Flash** (2024-12-11; small): https://blog.google/innovation-and-ai/models-and-research/google-deepmind/google-gemini-ai-update-december-2024/
- Google DeepMind — **Gemini 2.0 Pro Experimental** (2025-02-05; general): https://blog.google/innovation-and-ai/models-and-research/google-deepmind/gemini-model-updates-february-2025/
- Google DeepMind — **Gemini 2.0 Flash-Lite** (2025-02-05; small): https://blog.google/innovation-and-ai/models-and-research/google-deepmind/gemini-model-updates-february-2025/
- Google DeepMind — **Gemini 2.5 Flash** (2025-04-17; small): https://blog.google/products-and-platforms/products/gemini/gemini-2-5-flash-preview/
- Google DeepMind — **Gemini 2.5 Flash-Lite** (2025-06-17; small): https://blog.google/products-and-platforms/products/gemini/gemini-2-5-model-family-expands/
- xAI — **Grok-1** (2023-11-03; general): https://x.ai/news/grok
- xAI — **Grok-1.5** (2024-03; general): https://x.ai/news/grok-1.5
- xAI — **Grok-1.5V** (2024-04-12; vision): https://x.ai/news/grok-1.5v
- xAI — **Grok-2 mini** (2024-08-13; small): https://x.ai/news/grok-2
- xAI — **Grok-3 mini** (2025-02-19; reasoning): https://x.ai/news/grok-3
- Meta — **Llama 2 7B** (2023-07-18; open_weight): https://ai.meta.com/blog/llama-2/
- Meta — **Llama 2 13B** (2023-07-18; open_weight): https://ai.meta.com/blog/llama-2/
- Meta — **Llama 2 70B** (2023-07-18; open_weight): https://ai.meta.com/blog/llama-2/
- Meta — **Llama 3 8B** (2024-04-18; open_weight): https://ai.meta.com/blog/meta-llama-3
- Meta — **Llama 3 70B** (2024-04-18; open_weight): https://ai.meta.com/blog/meta-llama-3
- Meta — **Llama 3.1 8B** (2024-07-23; open_weight): https://ai.meta.com/blog/meta-llama-3-1
- Meta — **Llama 3.1 70B** (2024-07-23; open_weight): https://ai.meta.com/blog/meta-llama-3-1
- Meta — **Llama 3.2 1B** (2024-09-25; small): https://ai.meta.com/blog/llama-3-2-connect-2024-vision-edge-mobile-devices/
- Meta — **Llama 3.2 3B** (2024-09-25; small): https://ai.meta.com/blog/llama-3-2-connect-2024-vision-edge-mobile-devices/
- Meta — **Llama 3.2 11B Vision** (2024-09-25; vision): https://ai.meta.com/blog/llama-3-2-connect-2024-vision-edge-mobile-devices/
- Meta — **Llama 3.2 90B Vision** (2024-09-25; vision): https://ai.meta.com/blog/llama-3-2-connect-2024-vision-edge-mobile-devices/
- Meta — **Llama 4 Scout** (2025-04-05; vision): https://ai.meta.com/blog/llama-4-multimodal-intelligence/
- Meta — **Llama 4 Maverick** (2025-04-05; vision): https://ai.meta.com/blog/llama-4-multimodal-intelligence/
- Mistral — **Mixtral 8x22B** (2024-04-17; open_weight): https://mistral.ai/news/mixtral-8x22b/
- Mistral — **Codestral 22B** (2024-05-29; coding): https://mistral.ai/news/
- Mistral — **Mathstral 7B** (2024-07-16; reasoning): https://mistral.ai/news/
- Mistral — **Codestral Mamba** (2024-07-16; coding): https://mistral.ai/news/
- Mistral — **Pixtral 12B** (2024-09-17; vision): https://docs.mistral.ai/resources/release-notes
- Mistral — **Mistral Small 24.09** (2024-09-17; small): https://docs.mistral.ai/resources/release-notes
- Mistral — **Ministral 3B** (2024-10-16; small): https://mistral.ai/news/
- Mistral — **Ministral 8B** (2024-10-16; small): https://mistral.ai/news/
- Mistral — **Pixtral Large** (2024-11-18; vision): https://docs.mistral.ai/resources/release-note/2024-11-18-mistral-large-2-1-and-pixtral-large-release
- Mistral — **Mistral Large 2.1** (2024-11-18; general): https://docs.mistral.ai/resources/release-note/2024-11-18-mistral-large-2-1-and-pixtral-large-release
- Mistral — **Codestral 25.01** (2025-01-13; coding): https://mistral.ai/news/
- Mistral — **Mistral Saba** (2025-02-17; general): https://mistral.ai/news/
- Mistral — **Devstral Small 1.0** (2025-05-21; coding): https://docs.mistral.ai/resources/release-note/2025-05-21-devstral-small-release
- Mistral — **Codestral Embed** (2025-05-28; embedding): https://mistral.ai/news/
- Mistral — **Voxtral** (2025-07-15; audio): https://mistral.ai/news/
- Mistral — **Codestral 25.08** (2025-08-01; coding): https://mistral.ai/news/
- DeepSeek — **DeepSeek-Coder-V2** (2024-06-14; coding): https://api-docs.deepseek.com/updates/
- DeepSeek — **DeepSeek V2.5** (2024-09-05; general): https://api-docs.deepseek.com/news/news0905/
- DeepSeek — **DeepSeek R1-Zero** (2025-01; reasoning): https://api-docs.deepseek.com/updates/
- DeepSeek — **DeepSeek V3.2-Speciale** (2025-12-01; reasoning): https://api-docs.deepseek.com/news/news251201/
- Microsoft AI / MAI — **MAI-1-preview** (2025-08-28; general): https://microsoft.ai/news/two-new-in-house-models/
- Microsoft AI / MAI — **MAI Voice 1** (2025-08-28; audio): https://microsoft.ai/news/two-new-in-house-models/
- Moonshot AI / Kimi — **Kimi-VL-A3B-Instruct** (2025-04; vision): https://huggingface.co/moonshotai/Kimi-VL-A3B-Instruct
- Moonshot AI / Kimi — **Kimi-Audio-7B** (2025-05; audio): https://huggingface.co/moonshotai/Kimi-Audio-7B
- Moonshot AI / Kimi — **Kimi-Dev-72B** (2025-06; coding): https://huggingface.co/moonshotai/Kimi-Dev-72B

**Graphic:** `archive/v2.0.0/ai-model-timeline-v2.0.0-2026-11-29.svg`

**Snapshot:** `archive/v2.0.0/models-v2.0.0-2026-11-29.json`

**Historical graphics:** Existing v1.0.0, v1.1.0, v1.2.0 archives preserved unchanged.

**Limitations:** This is an expanded *documented inventory*, not a claim of exhaustive coverage. Broad provider news pages or catalogs do not individually prove every date; these entries should be upgraded to model-specific first-party URLs when possible. Preview announcements are distinct from later public availability, and month precision is retained where exact dates were not verified.

## [1.2.0] — 2026-11-29 (graphic release)

**Why:** Reconcile the two models unique to unmerged PR #204 without merging that branch's conflicting v1.1.0 archive.

**Added:** GPT-5.5 Cyber (limited preview May 7, 2026; PR #204 incorrectly used June 22) and GPT-5.6 Cyber (August 10, 2026); both restricted. GPT-6 Cyber already exists in v1.1.0 and is not duplicated.

**Official evidence:** https://openai.com/index/gpt-5-5-with-trusted-access-for-cyber/ and https://openai.com/index/expanding-daybreak-as-the-cyber-defense-window-narrows/

**Graphic:** `archive/v1.2.0/ai-model-timeline-v1.2.0-2026-11-29.svg`

**Data snapshot:** `archive/v1.2.0/models-v1.2.0-2026-11-29.json`

**Count:** 127 model entries. Historic v1.0.0 (122) and v1.1.0 (125) retained unchanged.

## [1.1.0] — 2026-11-29 (graphic release)

**Why:** Restore three documented models omitted from the original 122-record inventory.

**Added:** GPT-6 Cyber (Nov 5, restricted); GPT-Image-2.6 Sunburst and GPT-Image-2.6 Flare (Nov 4).

**Verified sources:** https://openai.com/index/introducing-gpt-6-cyber/ and https://developers.openai.com/api/docs/changelog

**Graphic:** `archive/v1.1.0/ai-model-timeline-v1.1.0-2026-11-29.svg`

**Data snapshot:** `archive/v1.1.0/models-v1.1.0-2026-11-29.json`

**Count:** 125 models; previous v1.0.0 (122 models) preserved unchanged.

Every new graphic must receive a unique project version, creation date, immutable archive path, and explanation.

## [1.0.4] — 2026-11-29 (project-only; graphic unchanged)
- Added permanent first-party model-release reference registry (`data/sources.json`) for nine tracked providers, plus secondary discovery indexes.
- Added `data/source-checks.json` for persistent verified fetch metadata; initially empty rather than claiming checks occurred.
- Added a read-only website checker with SHA-256 content fingerprints, HTTP cache validators, per-source status, and optional `--write` / `--report` flags.
- Added offline checker tests to existing GitHub Actions integrity workflow.
- **No new model entries or graphic changes.** Graphic remains v1.0.0 (2026-11-23).

## [1.0.3] - 2026-11-23 (project-only; graphic unchanged)
- Added on-demand download buttons for the last archived graphic in SVG and PNG formats.
- Added per-version SVG/PNG download buttons to the historical graphics section.
- Downloads use the archived SVG bytes; PNG conversion happens entirely in the browser without creating a new repository file or graphic release.
- Kept graphic v1.0.0 and its 2026-11-23 creation date and filename unchanged.
- Existing 122 model records and historical data snapshots remain untouched.

## [1.0.2] - 2026-11-23 (project-only; graphic unchanged)
- Separated `project_version` from `graphic_version` and `graphic_created`.
- Updated the page header, footer, archive link, and SVG/PNG export filenames to use the correct graphic metadata.
- Added SHA-256 comparison of the rendered SVG to the immutable archived graphic. UI-only and source-only changes do not generate a new image.
- Updated the release builder to create new archived graphics only if the rendered SVG changed; validation supports the separate versions and checks the archived snapshot.
- Added dynamic year support for future model launches, without changing the existing 2023–2026 graphic.
- **Graphic remains v1.0.0, created 2026-11-23.** No model records or historical graphics were changed.

## [1.0.1] - 2026-11-23 (UI-only)
- Added keyboard-accessible sorting on every release-table column header.
- Repeated clicks toggle ascending/descending; release dates sort chronologically, even with month-only precision.
- Added visible sort indicators and `aria-sort` state for screen readers.
- The model dataset and SVG archive remain unchanged, so **no new graphic** was created. v1.0.0 remains the canonical release-graphic version.

## [1.0.0] - 2026-11-23

**Graphic:** `archive/v1.0.0/ai-model-timeline-v1.0.0-2026-11-23.svg`

**Data snapshot:** `archive/v1.0.0/models-v1.0.0-2026-11-23.json`

**Why created:** First reproducible canonical baseline replaces earlier manually generated and inconsistent graphics. Table and SVG now derive from one dataset.

**Included:** 122 distinct named model entries across OpenAI, Anthropic, Google DeepMind, xAI, Meta, Mistral, DeepSeek, Microsoft AI / MAI and Moonshot AI / Kimi, spanning 2023–2026.

**Corrected from earlier graphics:** Removed duplicate/misdated OpenAI milestones; separated GPT-6 Sol and Luna, GPT-5.6 variants, GPT-6.2 variants; retained limited-access GPT-6 Rosalind; included recent Gemini 4 Neon, MAI Code 2 family, Kimi K2.8 Preview; represented Mistral Large 4 as one model (preview October 6, GA/open weights November 5).

**Verification caveat:** 23 model-specific first-party links; 99 records link to broader first-party catalogs and are candidates for further per-model date verification. Month-level dates remain month-level.

**Exports:** SVG archived in GitHub. PNG export available in-browser, with the same version and date filename; no separate PNG artifact committed in v1.0.0.

## [0.1.0] - 2026-11-23
Project scaffolding, source-of-truth JSON structure, renderer prototype, versioned archival conventions. No canonical graphic was published for v0.1.0.
