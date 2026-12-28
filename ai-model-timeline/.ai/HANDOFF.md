# AI Model Timeline — Maintainer handoff

## Release 2.10.2 — December 28, 2026

Project lives in `jasrasr/website/ai-model-timeline/`; production: https://jasr.me/ai-model-timeline/. Publish by reviewable PR against main, then deploy through the existing website workflow. This release is prepared for PR review; do not assume it is live until merged and deployed.

- 250 models / 18 platform milestones / four years (2023–2026) / ten providers.
- Access: 237 public, 9 restricted, 4 mixed. Initial preview/beta: 24 (overlapping, not a current preview count). 18 last-confirmed-available observations; no asterisk does not mean retired.
- The complete full-width interactive and permanent graphic now use the same model and milestone entries. Gold stars represent milestones, green asterisks dated availability. Full static SVG has source links; PNG cannot be interactive.
- All 63 previously month-only model records now have evidence-supported days. Five cross-month/year corrections and ten additional initial-preview records; no new models, removals or access changes. Evidence and candidate follow-ups: [historical date audit](../docs/historical-date-audit-2026-12-28.md).
- Maintain historical dates and account evidence separately. ChatGPT iOS Plus; Claude iOS Enterprise; Grok iOS Free (Build Beta only confirmed); Gemini iOS Google One (AI tier unverified, Helium available, Neon/Carbon locked on observed account). Do not treat these as universal availability or publish personal account identifiers.

## Canonical files and generated outputs

- `data/models.json` and `data/milestones.json`: one distinct model or milestone per stable ID; source links and date precision; do not invent days.
- `data/highlights.json`: curated IDs, not another inventory.
- `data/sources.json`: monitoring registry. `data/source-checks.json`: actual fetch state only.
- `assets/js/render-core.js`: shared full-width renderer; `assets/js/timeline.js`: live table, filters and downloads; `assets/js/timeline-summary.js`: overall status; `index.php`: UI.
- `latest.svg`, `latest.png`, `data/latest-images.sha256`: stable full-width outputs; `archive/manifest.json`: immutable versions.
- Starting at v2.10.2, full snapshots contain both models and milestones; older full archives intentionally contain models only. Renderer gates preserve their exact SVG bytes. Full historical PNGs are exported from archived SVG in the browser.
- `compact/`, `highlights/` and `slices/`: stable and versioned SVG/PNG; only affected images get new versions. Never rewrite or delete older archives.
- `README.md`, `CHANGELOG.md` and `project.json`: synchronize release state and docs.

## Weekly monitoring

The existing AI Model Release Check runs Mondays at 8:00 AM Eastern (America/New_York). Z.ai/GLM is now explicitly included alongside OpenAI, Anthropic, Google DeepMind/Gemini, xAI/Grok, Meta, Mistral, DeepSeek, Microsoft AI/MAI and Moonshot AI/Kimi. Existing instructions and schedule retained. Next scheduled Monday: January 4, 2027 at 8:00 AM Eastern. Check first-party launch dates and access; compare main and open PRs; distinguish models, aliases, access expansions and platform milestones; do not autonomously publish unverified findings. The source-check script is opt-in and read-only with respect to model data.

## Release and verification workflow

From this project directory:
```sh
npm ci
node scripts/new-release.cjs --version X.Y.Z --reason "Meaningful reason" --changes "Detailed changes"
node scripts/validate.cjs
for test in scripts/test-*.cjs; do node "$test" || exit 1; done
node scripts/build-views.cjs
node scripts/build-slices.cjs
git diff --check
```

Update revision metadata, README, changelog and handoff together; verify the rendered full SVG contains exactly one source-linked capsule per model and one source-linked star per milestone, including filtered live exports. Check all latest PNG dimensions/hashes and archive integrity. New SVG content (including milestone or source-link changes) triggers a full graphic release; non-rendered notes alone do not. Derived views compare their own content independently. Use the existing GitHub Actions integrity checks, and create a PR. Preserve earlier archive URLs and byte checksums.

## Outstanding review

The historical audit documents additional candidate models and possible family umbrella duplicates (Gemini 2.0, Llama 4 and Fable/Mythos 5.2). Review separately against first-party evidence and device picker aliases before altering counts. This release does not claim all already-day-dated rows or every potential model have been comprehensively re-audited.
