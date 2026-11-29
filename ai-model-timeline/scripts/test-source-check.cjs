#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {validateRegistry,normalize,checkOne}=require('./check-sources.cjs');
const reg=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/sources.json'),'utf8'));
assert.ok(validateRegistry(reg)>=18,'Expected primary source registry');
assert.ok(reg.sources.filter(s=>s.tier==='official').length>=9,'Official sources');
assert.equal(new Set(reg.sources.map(s=>s.id)).size,reg.sources.length);
const source=reg.sources[0];
const makeResponse=(body,status=200)=>({
 status,ok:status>=200&&status<300,url:source.url,
 headers:{get:n=>({'content-type':'text/html','etag':'"abc"'}[n]||null)},
 text:async()=>body
});
const fake=(body,status=200)=>async()=>makeResponse(body,status);
(async()=>{
 const now=()=> '2026-11-29T12:00:00.000Z';
 let a=await checkOne(source,null,fake('<h1>Model A</h1>'),now);
 assert.equal(a.result.status,'baseline');
 const b=await checkOne(source,a.next,fake('<h1>Model A</h1>'),now);
 assert.equal(b.result.status,'unchanged');
 const c=await checkOne(source,a.next,fake('<h1>Model B</h1>'),now);
 assert.equal(c.result.status,'changed');
 const d=await checkOne(source,a.next,fake('',304),now);
 assert.equal(d.result.status,'unchanged');
 const e=await checkOne(source,a.next,async()=>{throw Error('Fetch unavailable');},now);
 assert.equal(e.result.status,'error');
 assert.deepEqual(e.next,a.next,'Keep previous successful checkpoint on failure');
 assert.equal(normalize('<style>noise</style><p>Model    A</p>','text/html'),'Model A');
 console.log('PASS: registry, baseline/unchanged/changed/304/error and source-state preservation');
})().catch(e=>{console.error(e);process.exitCode=1;});
