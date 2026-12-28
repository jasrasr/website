#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const render=require('../assets/js/render-core.js');
const models=JSON.parse(fs.readFileSync(path.join(root,'data/models.json'),'utf8')).models;
const manifest=JSON.parse(fs.readFileSync(path.join(root,'archive/manifest.json'),'utf8'));
const release=manifest.releases.find(r=>r.version===manifest.latest);
const original=fs.readFileSync(path.join(root,release.graphic),'utf8');
const standard=render(models,{version:release.version,created:release.created});
assert.equal(standard,original,'Default SVG must remain byte-for-byte identical to published archive');
const allPlatforms=[...new Set(models.map(m=>m.platform))];
assert.equal(allPlatforms.length,10,'All ten providers represented');
const hidden=new Set(['OpenAI','Anthropic']);
const filtered=render(models,{version:release.version,created:release.created},new Set(),undefined,hidden,false);
assert(!filtered.includes('class="lab">OpenAI</text>'));
assert(!filtered.includes('class="lab">Anthropic</text>'));
assert(filtered.includes('class="lab">Google DeepMind</text>'));
assert.equal((filtered.match(/ rx="9" width="\d+"/g)||[]).length,models.filter(m=>!hidden.has(m.platform)).length);
const linked=render(models,{version:release.version,created:release.created},new Set(),undefined,new Set(),true);
assert.equal((linked.match(/class="model-link"/g)||[]).length,models.length,'Every capsule needs a source anchor');
assert(linked.includes('href="https://'));
assert(!original.includes('class="model-link"'),'Published archive is intentionally not changed');
const fewerYears=render(models,{version:release.version,created:release.created},new Set([2023,2024]),undefined,new Set(),true);
assert(!fewerYears.includes('class="yr" x=') || fewerYears.includes('>2025</text>'),'Year controls should leave later years visible');
const js=fs.readFileSync(path.join(root,'assets/js/timeline.js'),'utf8');
assert(js.includes('drawRows();drawTimeline();'),'Platform toggle must redraw both table and graphic');
assert(js.includes('const filteredModels=()=>ms.filter'),'Table must filter using shared visibility');
assert(js.includes('!collapsedYears.has(Number(m.release_date.slice(0,4)))'),'Year filters must apply to table rows');
assert(js.includes('!hiddenPlatforms.has(m.platform)'),'Platform filters must apply to table rows');
assert(js.includes('button.setAttribute(\'aria-expanded\',String(expanded));\n  button.textContent=(expanded?\'Hide \':\'Show \')+year;\n  drawRows();drawTimeline();'),'Year toggle must redraw both table and graphic');
assert(js.includes('const visible=filteredModels()'),'Graphic visible count must share table filter');
assert(js.includes('model-source-link'),'Model name must link directly to source');
const page=fs.readFileSync(path.join(root,'index.php'),'utf8');
assert(page.includes('id="historyVersion"')&&page.includes('id="historyFormat"')&&page.includes('id="historyDownload"'),'One archive selector with one download action');
assert(!page.includes('data-sort="status"')&&!page.includes('data-sort="access"'),'Redundant columns must be removed');
assert(js.includes("m.access==='restricted'||m.access==='mixed'"),'Non-public access should still be visible');
assert(js.includes("if(choice==='json')"),'Archive selector must support JSON snapshots');
assert(js.includes("const releases=(data.releases||[]).filter"),'Archive picker must load manifest versions');
assert.equal((page.match(/<th scope="col"/g)||[]).length,3,'Use exactly three table columns');

const sample=['A','B','Microsoft-Decision-1.1'].map((model,i)=>({
 model,platform:i===2?'Microsoft AI / MAI':'OpenAI',release_date:'2026-01-01'
}));
const boxes=items=>Array.from(render(items).matchAll(/<rect x="(\d+)" y="\d+" rx="9" width="(\d+)"/g),m=>m.slice(1).map(Number));
const [first,second,long]=boxes(sample);
assert.deepEqual(boxes(sample.slice(0,2)),[first,second]);
assert(long[1]>first[1]);
assert.equal(second[0]-first[0]-first[1],6);
console.log('PASS: independent widths, spacing, filters, compact table and archive downloader');

// Keep overall-status coverage in the existing integrity workflow.
require("./test-overall-status.cjs");
