#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const {entries,render}=require('../assets/js/render-variants.js');
const models=JSON.parse(read('data/models.json')).models;
const milestones=JSON.parse(read('data/milestones.json')).milestones;
const all=entries(models,milestones),view=(mode,arr,label)=>render(arr,{mode,label,version:'2.8.0'});
const old=(mode,arr,label)=>render(arr,{mode,label,version:'2.7.0'});
const dims=svg=>svg.match(/width="(\d+)" height="(\d+)"/).slice(1).map(Number);
for(const [mode,arr,label] of [
  ['provider',all.filter(x=>x.platform==='Mistral'),'Mistral'],
  ['year',all.filter(x=>x.date.startsWith('2026')),'2026'],
  ['compact',all,''],
  ['highlights',all.slice(0,40),'']
]){
 const svg=view(mode,arr,label),prev=old(mode,arr,label);
 const [w]=dims(svg),[oldW]=dims(prev);
 assert(w<oldW,mode+' must become narrower than prior fixed layout');
 assert.equal((svg.match(/<a href=/g)||[]).length,arr.filter(x=>x.url?.startsWith('https://')).length);
 assert.equal((svg.match(/class="pill"/g)||[]).length,arr.filter(x=>x.kind==='model').length);
 assert.equal((svg.match(/class="star"/g)||[]).length,arr.filter(x=>x.kind==='milestone').length);
 const pillWidths=[...svg.matchAll(/<rect class="pill"[^>]*width="(\d+)"/g)].map(x=>+x[1]);
 assert(new Set(pillWidths).size>1,mode+' must size capsules independently');
 const quarters=[...svg.matchAll(/<rect x="\d+" y="\d+" width="(\d+)" height="34" rx="6" fill="#233953"/g)].map(x=>+x[1]);
 assert(new Set(quarters).size>1,mode+' must size quarter panels independently');
 console.log('PASS '+mode+' '+oldW+' => '+w+' pixels wide; '+pillWidths.length+' individually-sized capsules');
}
// Check historical releases at their own version, not the new latest manifest.
// This must still work after a new layout version has been published.
const curated=require('../assets/js/render-variants.js').highlights(all,JSON.parse(read('data/highlights.json')));
for(const [mode,items] of [['compact',all],['highlights',curated]]){
 const file=''+mode+'/archive/v2.7.0/ai-model-timeline-'+mode+'-v2.7.0-2026-12-21.svg';
 assert.equal(render(items,{mode,version:'2.7.0'}),read(file),'Historical '+mode+' SVG must remain reproducible');
}
