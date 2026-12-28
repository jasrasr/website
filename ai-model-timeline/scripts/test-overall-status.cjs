#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {summarizeTimeline,renderTimelineSummary}=require('../assets/js/timeline-summary.js');
const root=path.resolve(__dirname,'..');
const read=file=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
const models=read('data/models.json').models;
const milestones=read('data/milestones.json').milestones;
const summary=summarizeTimeline(models,milestones);
assert.equal(summary.models,models.length);
assert.equal(summary.milestones,milestones.length);
assert.equal(summary.public+summary.restricted+summary.mixed+summary.otherAccess,summary.models);
assert.equal(summary.released+summary.announced+summary.otherStatus,summary.models);
assert.equal(summary.preview,models.filter(m=>m.initial_release_stage==='preview').length);
assert.equal(summary.years,new Set([...models.map(m=>m.release_date.slice(0,4)),...milestones.map(m=>m.date.slice(0,4))]).size);
assert.equal(summary.providers,new Set([...models,...milestones].map(m=>m.platform)).size);
const fixture=summarizeTimeline([
 {platform:'A',release_date:'2024-01',status:'released',access:'public',initial_release_stage:'preview'},
 {platform:'B',release_date:'2026-03-01',status:'announced',access:'restricted'},
 {platform:'A',release_date:'2026-08-01',status:'released',access:'mixed'},
 {platform:'A',release_date:'invalid',status:'new-status',access:'new-access'}
],[{platform:'C',date:'2027-04-01'}]);
assert.deepEqual(fixture,{models:4,milestones:1,years:3,providers:3,yearRange:'2024–2027',public:1,restricted:1,mixed:1,otherAccess:1,released:2,announced:1,otherStatus:1,preview:1});
assert.equal(summarizeTimeline([],[]).yearRange,'');
assert.throws(()=>summarizeTimeline(null,[]),/Invalid summary/);
const html=fs.readFileSync(path.join(root,'index.php'),'utf8');
const countKeys=[...html.matchAll(/data-summary-count="([^"]+)"/g)].map(m=>m[1]);
assert.equal(new Set(countKeys).size,countKeys.length);
for(const key of countKeys)assert.equal(typeof summary[key],'number',key);
const cells=countKeys.map(summaryCount=>({dataset:{summaryCount}}));
const other={dataset:{summaryHideZero:'otherAccess'},hidden:false},year={};
const section={querySelectorAll:q=>q==='[data-summary-count]'?cells:[other],querySelector:()=>year,setAttribute:(k,v)=>{section[k]=v;}};
renderTimelineSummary(section,summary);
assert.equal(cells.find(c=>c.dataset.summaryCount==='models').textContent,String(models.length));
assert.equal(year.textContent,summary.yearRange);
assert.equal(other.hidden,summary.otherAccess===0);
assert.equal(section['aria-busy'],'false');
assert(html.includes('assets/js/timeline-summary.js'));
console.log('PASS overall summary: '+JSON.stringify(summary));
