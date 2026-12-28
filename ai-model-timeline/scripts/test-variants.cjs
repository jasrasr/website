#!/usr/bin/env node
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const data=JSON.parse(read('data/models.json')),milestones=JSON.parse(read('data/milestones.json')),highlights=JSON.parse(read('data/highlights.json')),manifest=JSON.parse(read('data/view-manifest.json'));
const {entries,highlights:filterHighlights,render}=require('../assets/js/render-variants.js');
const all=entries(data.models,milestones.milestones);
const curated=filterHighlights(all,highlights);
assert.equal(all.length,data.models.length+milestones.milestones.length);
assert.equal(curated.length,highlights.model_ids.length+highlights.milestone_ids.length);
for(const [mode,items] of [['compact',all],['highlights',curated]]){
 const v=manifest.views[mode];
 assert(v,'Missing '+mode+' manifest');
 assert.equal(v.models,items.filter(x=>x.kind==='model').length);
 assert.equal(v.milestones,items.filter(x=>x.kind==='milestone').length);
 const archived=read(v.archive),alias=read(v.latest),expected=render(items,{mode,version:v.version});
 assert.equal(archived,alias,'Stable alias and versioned SVG must match');
 assert.equal(alias,expected,mode+' SVG must be regenerated when model or milestone inventory changes');
 const availability=require('../assets/js/render-core.js');
 const availableCount=items.filter(x=>x.kind==='model'&&availability.modelAvailabilityDescription(x)).length;
 assert.equal((alias.match(/class="availability-mark"/g)||[]).length,availableCount,'Positive availability evidence must be marked in every current graphic');
 if(availableCount)assert(availability.availabilityGraphicEnabled(v.version),'Marked image must use a supported graphic version');
 for(const entry of items.filter(x=>x.kind==='model'&&availability.modelAvailabilityDescription(x)))assert(alias.includes(availability.modelAvailabilityDescription(entry)),'Published image must contain dated plan/mode evidence');
 const match=alias.match(/width="(\d+)" height="(\d+)"/);
 assert(match,'SVG dimensions absent');
 assert.equal(+match[1],v.width);
 assert.equal(+match[2],v.height);
 assert(v.width<=3300,'Variant is too wide: '+v.width);
 const links=(alias.match(/<a href=/g)||[]).length;
 assert.equal(links,items.filter(x=>typeof x.url==='string'&&x.url.startsWith('https://')).length,'Every sourced item should remain clickable');
 const versionedPng=v.archive_png||v.archive.replace(/\.svg$/,'.png');
 if(fs.existsSync(path.join(root,v.latest_png))||fs.existsSync(path.join(root,versionedPng))){
  assert(fs.existsSync(path.join(root,v.latest_png))&&fs.existsSync(path.join(root,versionedPng)),'PNG alias and archive must be published together');
  const a=fs.readFileSync(path.join(root,v.latest_png)),b=fs.readFileSync(path.join(root,versionedPng));
  assert(a.equals(b),'PNG alias drifted from historical version');
  assert.equal(a.subarray(0,8).toString('hex'),'89504e470d0a1a0a','Invalid PNG');
  assert.equal(a.readUInt32BE(16),v.width);assert.equal(a.readUInt32BE(20),v.height);
 }
 console.log('PASS '+mode+' '+v.width+'x'+v.height+' '+v.models+' models / '+v.milestones+' milestones');
}
const generator=read('scripts/new-release.cjs');
assert(generator.includes("'build-views.cjs'"),'Next release must generate the variant views');
const site=read('index.php');
assert(site.includes('href="compact/"')&&site.includes('href="highlights/"'),'Main site must link both views');
