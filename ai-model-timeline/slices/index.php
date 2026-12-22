<?php
// Static read-only export catalog. The SVG/PNG images are generated in CI.
$meta = json_decode((string) @file_get_contents(__DIR__ . '/../data/slice-manifest.json'), true);
$version = htmlspecialchars((string) ($meta['version'] ?? 'unknown'), ENT_QUOTES, 'UTF-8');
?>
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="Download source-linked AI model timeline images for individual years and providers.">
<title>Year and Provider Images — AI Model Timeline</title>
<style>
:root{color-scheme:dark;background:#0b1220;color:#eaf3ff;font:16px system-ui,Segoe UI,Arial,sans-serif}
*{box-sizing:border-box}body{margin:0}main{max-width:1400px;margin:auto;padding:20px}h1{font-size:clamp(1.6rem,4vw,2.5rem)}
a{color:#9acbff}nav{display:flex;flex-wrap:wrap;gap:12px}
nav a,.links a{background:#192a43;border:1px solid #445b77;padding:11px 13px;border-radius:8px;text-decoration:none;display:inline-block}
fieldset{border:1px solid #3c526c;border-radius:11px;padding:14px;display:flex;gap:15px;flex-wrap:wrap;align-items:end}
label{display:grid;gap:6px}select{font:inherit;padding:10px;border-radius:8px;background:#1b2d44;color:#eaf3ff;border:1px solid #516b89}
.links{display:flex;gap:10px;flex-wrap:wrap;margin:18px 0}
.preview{background:#081221;border:1px solid #324861;border-radius:12px;padding:10px;overflow:auto}
.preview object{height:72vh;min-height:500px;width:100%;display:block}
.muted{color:#b2c6db}footer{margin-top:24px}
</style></head><body><main>
<nav aria-label="Timeline views"><a href="../">Full reference</a><a href="../compact/">Stacked timeline</a><a href="../highlights/">Major highlights</a><a href="../slices/" aria-current="page">Year &amp; provider exports</a></nav>
<h1>Year and Provider Images</h1>
<p class="muted">Export complete releases and major platform milestones for one year or one provider. All SVG model labels and milestone stars retain their recorded source links. Each view has a stable latest URL and immutable versioned SVG/PNG archives.</p>
<fieldset aria-label="Choose an image">
<label for="sliceKind">Image type<select id="sliceKind"><option value="year">Single year</option><option value="provider">Single provider</option></select></label>
<label for="sliceValue">Choose <span id="labelName">year</span><select id="sliceValue"></select></label>
</fieldset>
<p class="muted" id="sliceDetails" aria-live="polite">Loading image catalog…</p>
<div class="links" aria-label="Selected image downloads">
<a id="latestSvg" href="#">Download latest SVG</a>
<a id="latestPng" href="#">Download latest PNG</a>
<a id="archiveSvg" href="#">Download versioned SVG</a>
<a id="archivePng" href="#">Download versioned PNG</a>
</div>
<div class="preview"><object id="preview" type="image/svg+xml" aria-label="Selected source-linked timeline image">Select a year or provider to preview its image.</object></div>
<footer class="muted">Published slice catalog v<?=$version?> · Source data: <a href="../data/models.json">models.json</a>, <a href="../data/milestones.json">milestones.json</a> · <a href="../README.md">Documentation</a></footer>
<script>
'use strict';
const slices=<?=json_encode($meta['slices'] ?? [], JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT)?>;
const $=id=>document.getElementById(id),type=$('sliceKind'),chosen=$('sliceValue');
const url=p=>'../'+p;
const setLink=(id,src)=>$(id).href=url(src);
function update(){const e=slices.find(x=>x.kind===type.value&&x.value===chosen.value);if(!e){$('sliceDetails').textContent='No published images available.';return;}
setLink('latestSvg',e.latest);setLink('latestPng',e.latest_png);setLink('archiveSvg',e.archive);setLink('archivePng',e.archive_png);
$('preview').data=url(e.latest);
$('sliceDetails').textContent=e.value+' · '+e.models+' models · '+e.milestones+' milestones · '+e.width+' × '+e.height+' pixels · image v'+e.version+' ('+e.date+')';
}
function rebuild(){const options=slices.filter(x=>x.kind===type.value);const previous=chosen.value;chosen.replaceChildren();for(const e of options){const op=document.createElement('option');op.value=e.value;op.textContent=e.value;chosen.append(op);}
if(options.some(x=>x.value===previous))chosen.value=previous;
else if(type.value==='year'&&options.length)chosen.value=options[options.length-1].value;
$('labelName').textContent=type.value;update();}
type.addEventListener('change',rebuild);chosen.addEventListener('change',update);rebuild();
</script></main></body></html>
