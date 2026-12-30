<?php
// AI Model Timeline — version and last modified are kept in sync with data/models.json.
$meta = json_decode((string) @file_get_contents(__DIR__ . '/data/models.json'), true) ?: [];
$version = (string) ($meta['project_version'] ?? 'unknown');
$created = (string) ($meta['updated'] ?? 'unknown');
$graphicVersion = (string) ($meta['graphic_version'] ?? 'unknown');
$graphicCreated = (string) ($meta['graphic_created'] ?? 'unknown');
?>
<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="Source-linked history of major AI model releases from ten AI labs, 2023 to 2026.">
<title>Frontier AI Model Release Timeline</title>
<link rel="stylesheet" href="assets/css/timeline.css?v=availability-3">
</head>
<body><main>
<header><h1>Frontier AI Model Release Timeline</h1><p>One model and milestone inventory → matching graphics and release table.</p>
<div class="meta">Project v<?=htmlspecialchars($version)?> · Graphic v<?=htmlspecialchars($graphicVersion)?> (<?=htmlspecialchars($graphicCreated)?>) · Updated <?=htmlspecialchars($created)?> · <span id="count">Loading…</span></div></header>
<section id="overallStatus" aria-labelledby="overallStatusHeading" aria-busy="true">
<h2 id="overallStatusHeading">Overall status</h2>
<dl class="status-grid status-overview">
<div class="status-card"><dt>Total models</dt><dd data-summary-count="models">—</dd></div>
<div class="status-card"><dt>Total milestones</dt><dd data-summary-count="milestones">—</dd></div>
<div class="status-card"><dt>Years tracked</dt><dd data-summary-count="years">—</dd><dd class="status-detail" id="summaryYearRange"></dd></div>
<div class="status-card"><dt>Providers tracked</dt><dd data-summary-count="providers">—</dd></div>
</dl>
<div class="status-breakdown">
<section aria-labelledby="modelAccessHeading"><h3 id="modelAccessHeading">Model access</h3>
<dl class="status-grid status-access">
<div class="status-card status-public"><dt>Public</dt><dd data-summary-count="public">—</dd></div>
<div class="status-card status-restricted"><dt>Restricted</dt><dd data-summary-count="restricted">—</dd></div>
<div class="status-card status-mixed"><dt>Mixed</dt><dd data-summary-count="mixed">—</dd></div>
<div class="status-card" data-summary-hide-zero="otherAccess" hidden><dt>Other / unspecified</dt><dd data-summary-count="otherAccess">—</dd></div>
</dl></section>
<section aria-labelledby="releaseStatusHeading"><h3 id="releaseStatusHeading">Release status</h3>
<dl class="status-grid status-release">
<div class="status-card"><dt>Released</dt><dd data-summary-count="released">—</dd></div>
<div class="status-card status-preview"><dt>Preview launches</dt><dd data-summary-count="preview">—</dd></div>
<div class="status-card"><dt>Announced only</dt><dd data-summary-count="announced">—</dd></div>
<div class="status-card" data-summary-hide-zero="otherStatus" hidden><dt>Other / unspecified</dt><dd data-summary-count="otherStatus">—</dd></div>
</dl></section>
</div>
<p class="status-note">All tracked years and providers, regardless of filters. Preview launches are documented historical releases and may also be counted as public or restricted; not a count of models still in preview.</p>
<p id="summaryError" class="meta" role="status" hidden>Overall status unavailable.</p>
</section>
<p class="meta">Permanent full-width images (models and milestones in v2.10.2 and later)<br><a href="latest.svg"><code>https://jasr.me/ai-model-timeline/latest.svg</code></a><br><a href="latest.png"><code>https://jasr.me/ai-model-timeline/latest.png</code></a></p>
<section aria-label="Explore the timeline"><h2>Explore</h2><p class="meta">Choose how you want to read the same release data.</p><div class="actions"><a href="index.php" aria-current="page"><strong>Full reference</strong><small>Interactive timeline and release table</small></a><a href="compact/"><strong>Stacked timeline</strong><small>Every release in a compact vertical layout</small></a><a href="highlights/"><strong>Major highlights</strong><small>A focused view of the most important releases</small></a><a href="slices/"><strong>Year &amp; provider exports</strong><small>Browse individual SVG and PNG images</small></a></div></section>
<section class="actions" aria-label="Graphic downloads">
<button id="svgBtn" type="button" disabled>Download current SVG</button><button id="pngBtn" type="button" disabled>Download current PNG</button>
<a href="latest.svg" target="_blank" rel="noopener noreferrer" title="Permanent URL for newest published graphic">Latest SVG permalink</a>
<a href="latest.png" target="_blank" rel="noopener noreferrer" title="Permanent URL for newest published graphic">Latest PNG permalink</a>
<a href="CHANGELOG.md">Graphic changelog</a>
</section>
<section><h2>Timeline</h2><p class="meta">Show or hide years and providers below; both controls filter the graphic and release table. Select a model capsule or gold milestone marker to open its recorded source. Scroll horizontally to inspect more release periods. <span class="meta"><strong class="availability-symbol">*</strong> Last confirmed available; no asterisk means not confirmed. Account/plan availability may vary. <span id="availabilitySummary"></span></span></p><div id="timelineYears" class="timeline-years" role="group" aria-label="Timeline years"></div><div id="timelinePlatforms" class="timeline-platforms" role="group" aria-label="Visible model platforms"></div><div id="timeline" role="region" aria-label="Scrollable model release timeline" tabindex="0"></div></section>
<section><h2>Historical graphics</h2><p class="meta">Choose an archived version and file format. Full-width releases from v2.10.2 include models and milestones; earlier full-width archives are model-only. Downloads do not create new releases.</p><div id="history" class="history-picker" role="group" aria-label="Historical graphic downloads"><label for="historyVersion">Version</label><select id="historyVersion" aria-label="Archived version"></select><label for="historyFormat">Format</label><select id="historyFormat" aria-label="Download format"><option value="svg">SVG</option><option value="png">PNG</option><option value="json">JSON</option></select><button type="button" id="historyDownload" disabled>Download</button></div><p id="historyDetails" class="meta" aria-live="polite"></p><a id="historyPermalink" href="#" target="_blank" rel="noopener noreferrer" hidden>Direct link to selected historical SVG</a></section>
<section><h2>Release table</h2><p class="meta">The same year and platform filters above apply here. Select a column to sort. Model names and milestones link to their recorded sources; month-only dates retain YYYY-MM precision. Restricted or mixed access is marked beside models. <span class="meta"><strong class="availability-symbol">*</strong> Last confirmed available; no asterisk means not confirmed. Account/plan availability may vary.</span></p><div class="table-wrap"><table><thead><tr><th scope="col" aria-sort="ascending"><button type="button" class="sort-header" data-sort="release_date">Release date <span class="sort-arrow" aria-hidden="true">▲</span></button></th><th scope="col" aria-sort="none"><button type="button" class="sort-header" data-sort="platform">Platform <span class="sort-arrow" aria-hidden="true">↕</span></button></th><th scope="col" aria-sort="none"><button type="button" class="sort-header" data-sort="model">Model / milestone <span class="sort-arrow" aria-hidden="true">↕</span></button></th></tr></thead><tbody id="modelRows"></tbody></table></div></section>
<footer><small>Project v<?=htmlspecialchars($version)?> · Graphic v<?=htmlspecialchars($graphicVersion)?> · Modified <?=htmlspecialchars($created)?> · <a href="README.md">Methodology</a></small></footer>
</main><script src="assets/js/provider-logos.js?v=2.5.0"></script><script src="assets/js/render-core.js?v=2.10.2"></script><script src="assets/js/timeline-summary.js?v=overall-status-1"></script><script src="assets/js/timeline.js?v=2.10.2"></script><script defer src="https://jasr.me/github/webstats/assets/js/tracker.js"></script></body></html>
