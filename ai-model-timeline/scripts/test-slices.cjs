#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const {entries,render}=require('../assets/js/render-variants.js');
const d=JSON.parse(read('data/models.json')),ms=JSON.parse(read('data/milestones.json'));
const manifest=JSON.parse(read('data/slice-manifest.json')),all=entries(d.models,ms.milestones);
const years=[...new Set(all.map(e=>e.date.slice(0,4)))],providers=[...new Set(all.map(e=>e.platform))];
assert.equal(manifest.slices.length,years.length+providers.length,'All years and providers must have images');
assert.equal(new Set(manifest.slices.map(x=>x.kind+'/'+x.slug)).size,manifest.slices.length);
for(const item of manifest.slices){
 assert(['provider','year'].includes(item.kind));
 const selected=all.filter(e=>item.kind==='year'?e.date.startsWith(item.value):e.platform===item.value);
 const expected=render(selected,{mode:item.kind,label:item.value,version:item.version});
 const stable=read(item.latest),historical=read(item.archive);
 assert.equal(stable,historical,'SVG archive differs from stable permalink '+item.value);
 assert.equal(stable,expected,'SVG is stale '+item.value);
 const availability=require('../assets/js/render-core.js');
 const availableCount=selected.filter(x=>x.kind==='model'&&availability.modelAvailabilityDescription(x)).length;
 assert.equal((stable.match(/class="availability-mark"/g)||[]).length,availableCount,'Positive availability evidence must be marked in every current graphic');
 if(availableCount)assert(availability.availabilityGraphicEnabled(item.version),'Marked image must use a supported graphic version');
 for(const entry of selected.filter(x=>x.kind==='model'&&availability.modelAvailabilityDescription(x)))assert(stable.includes(availability.modelAvailabilityDescription(entry)),'Published image must contain dated plan/mode evidence');
 const match=stable.match(/width="(\d+)" height="(\d+)"/);
 assert(match&&+match[1]===item.width&&+match[2]===item.height);
 assert.equal((stable.match(/<a href=/g)||[]).length,selected.filter(x=>x.url?.startsWith('https://')).length,'Missing clickable event source');
 assert.equal(selected.filter(e=>e.kind==='model').length,item.models);
 assert.equal(selected.filter(e=>e.kind==='milestone').length,item.milestones);
 const png=fs.readFileSync(path.join(root,item.latest_png)),archivePng=fs.readFileSync(path.join(root,item.archive_png));
 assert(png.equals(archivePng),'PNG archive differs');
 assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 assert.equal(png.readUInt32BE(16),item.width);assert.equal(png.readUInt32BE(20),item.height);
 assert(item.latest.startsWith('slices/'+item.kind+'/'+item.slug+'/'),'Unexpected permalink shape');
}
assert(read('index.php').includes('href="slices/"'),'Main navigation missing');
assert(read('scripts/new-release.cjs').includes("'build-slices.cjs'"),'Future releases must update individual images');
assert(read('slices/index.php').includes('id="sliceKind"')&&read('slices/index.php').includes('id="sliceValue"'),'Selection controls missing');
console.log('PASS '+years.length+' individual year images and '+providers.length+' individual provider images, each with source links, aliases and immutable archive PNG/SVG pairs.');
