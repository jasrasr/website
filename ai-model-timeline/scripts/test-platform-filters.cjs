#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const render=require('../assets/js/render-core.js');
const models=JSON.parse(fs.readFileSync(path.join(root,'data/models.json'),'utf8')).models;
const milestones=JSON.parse(fs.readFileSync(path.join(root,'data/milestones.json'),'utf8')).milestones;
const all=render.timelineEntries(models,milestones);
const manifest=JSON.parse(fs.readFileSync(path.join(root,'archive/manifest.json'),'utf8'));
const release=manifest.releases.find(r=>r.version===manifest.latest);
const original=fs.readFileSync(path.join(root,release.graphic),'utf8');
const standard=render(all,{version:release.version,created:release.created},new Set(),undefined,new Set(),true);
assert.equal(standard,original,'Default SVG must remain byte-for-byte identical to published archive');
const allPlatforms=[...new Set(models.map(m=>m.platform))];
assert.equal(allPlatforms.length,10,'All ten providers represented');
const hidden=new Set(['OpenAI','Anthropic']);
const filtered=render(all,{version:release.version,created:release.created},new Set(),undefined,hidden,false);
assert(!filtered.includes('class="lab">OpenAI</text>'));
assert(!filtered.includes('class="lab">Anthropic</text>'));
assert(filtered.includes('class="lab">Google DeepMind</text>'));
assert.equal((filtered.match(/ rx="9" width="\d+"/g)||[]).length,models.filter(m=>!hidden.has(m.platform)).length);
const linked=render(all,{version:release.version,created:release.created},new Set(),undefined,new Set(),true);
assert.equal((linked.match(/class="model-link"/g)||[]).length,all.length,'Every capsule and milestone needs a source anchor');
assert(linked.includes('href="https://'));
assert.equal((original.match(/class="milestone-marker"/g)||[]).length,milestones.length);
assert.equal((filtered.match(/class="milestone-marker"/g)||[]).length,milestones.filter(m=>!hidden.has(m.platform)).length);
const fewerYears=render(all,{version:release.version,created:release.created},new Set([2023,2024]),undefined,new Set(),true);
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
// Continued availability is dated evidence, not release status or a milestone.
const availability=render.modelAvailabilityDescription;
const available=models.filter(m=>availability(m));
const observed=models.filter(m=>m.availability_observation);
for(const m of observed){
 const a=m.availability_observation;
 assert.match(a.checked_on,/^\d{4}-\d{2}-\d{2}$/);
 assert(['available','unavailable','unknown'].includes(a.status));
 assert(['account','provider'].includes(a.scope));
 assert(a.channel&&a.evidence,'Availability observations need channel and evidence');
 assert.equal(Boolean(availability(m)),a.status==='available');
}
const specimen=(channel,plan,mode)=>({...models[0],availability_observation:{
 status:'available',checked_on:'2026-12-28',channel,plan,mode,scope:'account',evidence:'test'
}});
const example=specimen('Grok iOS','Free','Build (Beta)');
assert.equal(availability(example),'Last confirmed available: 2026-12-28 via Grok iOS (Free plan; Build (Beta); account-specific observation).');
assert.match(availability(specimen('ChatGPT iOS','Plus')),/ChatGPT iOS \(Plus plan; account-specific observation\)/);
assert.match(availability(specimen('Claude iOS','Enterprise')),/Claude iOS \(Enterprise plan; account-specific observation\)/);
assert.equal(availability({...example,isMilestone:true}),'');
assert.equal(availability({...example,availability_observation:{...example.availability_observation,status:'unavailable'}}),'');
assert.equal(availability({...example,availability_observation:{...example.availability_observation,checked_on:''}}),'');
const withAvailability=render(all,{version:release.version,created:release.created},new Set(),undefined,new Set(),true,true);
assert.equal((withAvailability.match(/class="availability-mark"/g)||[]).length,available.length);
for(const m of available)assert(withAvailability.includes(availability(m)),'Live SVG should carry the dated plan/mode tooltip');
assert(withAvailability.includes('no * = not confirmed'));
assert.equal((standard.match(/class="availability-mark"/g)||[]).length,available.length,'Current published full SVG must include all positive availability observations');
const previous=manifest.releases.find(r=>r.version==='2.10.0');
const previousData=JSON.parse(fs.readFileSync(path.join(root,previous.dataset),'utf8'));
const previousSvg=fs.readFileSync(path.join(root,previous.graphic),'utf8');
assert.equal(render(previousData.models,{version:previous.version,created:previous.created}),previousSvg,'Pre-marker archive must remain reproducible');
assert(!previousSvg.includes('class="availability-mark"'),'Pre-marker archive is immutable');
const withoutClaude=render(all,{version:release.version,created:release.created},new Set(),undefined,new Set(['Anthropic']),true,true);
assert.equal((withoutClaude.match(/class="availability-mark"/g)||[]).length,available.filter(m=>m.platform!=='Anthropic').length);
assert(js.includes('const availability=modelAvailabilityDescription(m)')&&js.includes('availabilityMark'),'Table marks only shared, confirmed observations');
assert(js.includes("a.mode?' — '"),'Visible confirmation summary must include mode where applicable');
assert(page.includes('no asterisk means not confirmed')&&page.includes('id="availabilitySummary"'),'Visible explanation and plan summary must exist');
console.log('PASS: '+available.length+' dated availability marks, account plans/modes, filters, published marks and unchanged prior archives');
console.log('PASS: independent widths, spacing, filters, compact table and archive downloader');

// Keep overall-status coverage in the existing integrity workflow.
require("./test-overall-status.cjs");
