<?php
$mode = basename(__DIR__);
if (!in_array($mode, ['compact', 'highlights'], true)) { http_response_code(404); exit; }
$manifest = json_decode((string) @file_get_contents(__DIR__ . '/../data/view-manifest.json'), true);
$view = $manifest['views'][$mode] ?? [];
$label = $mode === 'compact' ? 'Complete Stacked Timeline' : 'Major Highlights Timeline';
$version = htmlspecialchars((string) ($view['version'] ?? 'unknown'), ENT_QUOTES, 'UTF-8');
$models = (int) ($view['models'] ?? 0);
$milestones = (int) ($view['milestones'] ?? 0);
$archived = htmlspecialchars('../' . (string) ($view['archive'] ?? ''), ENT_QUOTES, 'UTF-8');
$archivedPng = htmlspecialchars('../' . (string) ($view['archive_png'] ?? ''), ENT_QUOTES, 'UTF-8');
?>
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title><?=htmlspecialchars($label, ENT_QUOTES, 'UTF-8')?> — AI Model Timeline</title>
<style>
:root{color-scheme:dark;font:16px system-ui,-apple-system,Segoe UI,sans-serif;background:#0b1220;color:#f2f6fe}
*{box-sizing:border-box}body{margin:0}main{max-width:1500px;margin:auto;padding:24px}h1{font-size:clamp(1.6rem,4vw,2.9rem)}
nav{display:flex;gap:10px;flex-wrap:wrap}a{color:#9bceff}nav a,.links a{display:inline-block;background:#1a2a40;border:1px solid #425b78;padding:10px 14px;border-radius:8px;text-decoration:none}
.links{display:flex;gap:8px;flex-wrap:wrap;margin:15px 0 25px}.meta{color:#b4c3d5}.frame{border:1px solid #30435a;border-radius:12px;background:#091321;overflow:auto;padding:8px}
.frame object{display:block;width:100%;min-height:600px;height:80vh}footer{padding:24px 0;color:#a9b8c9}
</style></head><body><main>
<nav aria-label="Timeline views"><a href="../index.php">Full reference</a><a href="../compact/" aria-current="page">Stacked timeline</a><a href="../highlights/">Major highlights</a><a href="../slices/">Year &amp; provider exports</a></nav>
<h1><?=htmlspecialchars($label, ENT_QUOTES, 'UTF-8')?></h1>
<p class="meta">Graphic v<?=$version?> · <?=$models?> model releases · <?=$milestones?> platform milestones. Selecting an item in the interactive SVG opens its recorded source.</p>
<div class="links" aria-label="Downloads"><a href="latest.svg">Download latest SVG</a><a href="latest.png">Download latest PNG</a><a href="<?=$archived?>">Historical v<?=$version?> SVG</a><?php if (!empty($view['archive_png'])): ?><a href="<?=$archivedPng?>">Historical v<?=$version?> PNG</a><?php endif; ?></div>
<div class="frame"><object data="latest.svg" type="image/svg+xml" aria-label="AI timeline SVG with clickable official source links"><p>SVG not available. <a href="latest.svg">Open the image directly.</a></p></object></div>
<p class="meta">For full-size inspection, open the SVG in a new tab. This is a fixed-width layout; dense quarters wrap vertically rather than extending the overall image width.</p>
<footer><a href="../README.md">Data selection and archive methodology</a> · <a href="../index.php">Full model release table</a></footer>
</main></body></html>
