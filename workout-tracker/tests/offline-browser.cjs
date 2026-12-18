/* File Name: offline-browser.cjs
Author: Jason Lamb (with help from ChatGPT)
Description: Real Chromium service worker offline reopen, minimal context and exact replay.
Revision: 1.0.0 | Created/modified 2026-12-18 */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),{chromium}=require('playwright');
const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'index.php'),'utf8');
const html='<!doctype html>'+source.slice(source.indexOf('<html')).replace(/<\?=[\s\S]*?\?>/g,'#');
(async()=>{
 const scope='a'.repeat(64),visitId='b'.repeat(24),entryId='c'.repeat(24),today='2026-12-18',now=Math.floor(Date.now()/1000);
 let account=scope,rejectPending=false;const records=[],receipts=[],errors=[];
 const visit={id:visitId,revision:1,date:today,home_workout:false,status:'active',started_at:now-300,last_activity:now-30,activity_at:now-30,running_since:now-300,elapsed_seconds:0,ended_at:null,server_now:now,stale:false,idle_seconds:7200,history:[]};
 const server=http.createServer(async(req,res)=>{
  try{
   const url=new URL(req.url,'http://localhost');
   if(url.pathname==='/workout-tracker/'&&url.searchParams.has('api')){
    res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');
    if(req.method==='GET')return res.end(JSON.stringify({account_scope:account,csrf:'synthetic',entries:account===scope?records:[],visits:account===scope?[visit]:[],membership:null,ai_available:false,backup_available:true,dashboard:{schema:1,revision:0,units:'metric',layout:['planner','recap','stats','attendance','membership','measurements','progress'].map(id=>({id,visible:true})),profile:{birth_date:null,height:null},measurements:[]}}));
    const chunks=[];for await(const chunk of req)chunks.push(chunk);
    const form=await new Request('http://localhost'+req.url,{method:'POST',headers:req.headers,body:Buffer.concat(chunks)}).formData();
    assert.equal(account,scope);assert.equal(form.get('account_scope'),scope);assert.ok(['log_live_set','log_offline_exercise'].includes(form.get('action')));
    const input=JSON.parse(form.get('set'));assert.equal(input.visit_id,visitId);
    const timed=form.get('action')==='log_offline_exercise';
    if(rejectPending){res.statusCode=409;return res.end(JSON.stringify({error:'Visit changed elsewhere. Review before retrying.'}));}
    if(timed){assert.equal(input.entry.source_units.distance_miles.unit,'km');assert.ok(Math.abs(input.entry.distance_miles*1.609344-5)<1e-8);assert.equal(input.entry.duration_seconds,18);}
    else {assert.equal(input.set.source_weight.unit,'kg');assert.ok(Math.abs(input.set.weight_lb*0.45359237-input.set.source_weight.value)<1e-8);}
    const duplicate=receipts.some(r=>r.operation_id===input.operation_id);
    if(!duplicate){
     receipts.push(input);
     if(timed){records.push({id:'e'.repeat(24),_revision:'d'.repeat(64),exercise:input.exercise,visit_id:visitId,session_id:'e'.repeat(24),home_workout:false,...input.entry});}
     else {
      if(!records.length)records.push({id:entryId,_revision:'d'.repeat(64),date:today,exercise:input.exercise,live_strength:true,visit_id:visitId,session_id:entryId,sets_detail:[],home_workout:false});
      records[0].sets_detail.push(input.set);
     }
    }
    return res.end(JSON.stringify({entry:timed?records[1]:records[0],duplicate}));
   }
   if(url.pathname==='/workout-tracker/'||url.pathname==='/workout-tracker/index.php'){res.setHeader('Content-Type','text/html');res.setHeader('Cache-Control','no-store');return res.end(html);}
   const file=path.basename(url.pathname);if(!/^[a-z0-9-]+\.(js|css|html|webmanifest|png)$/.test(file)||!fs.existsSync(path.join(root,file))){res.statusCode=404;return res.end();}
   res.setHeader('Content-Type',file.endsWith('.js')?'application/javascript':file.endsWith('.css')?'text/css':file.endsWith('.html')?'text/html':file.endsWith('.png')?'image/png':'application/manifest+json');
   return res.end(fs.readFileSync(path.join(root,file)));
  }catch(e){errors.push(e.message);res.statusCode=500;res.end('{}');}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port+'/workout-tracker/';
 const browser=await chromium.launch({headless:true});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:2,hasTouch:true});
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);await page.locator('#liveSetSave').waitFor({state:'visible'});
  await page.locator('#offlineSettings summary').click();
  page.once('dialog',d=>d.accept());await page.locator('#offlineEnable').click();
  await page.locator('#offlineDisableOnline').waitFor({state:'visible'});
  await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
  const cached=await page.evaluate(async()=>{const all=[];for(const key of await caches.keys())for(const req of await (await caches.open(key)).keys())all.push(req.url);return all;});
  assert.equal(cached.length,11);assert.ok(cached.every(u=>/\/(offline\.html|offline\.css|offline-context\.js|offline-shell\.js|live-outbox\.js|units\.js|manifest\.webmanifest|icon-192\.png|icon-512\.png|icon-maskable-512\.png|apple-touch-icon\.png)$/.test(u)),'Only explicit neutral static assets cached');
  const manifest=await page.evaluate(async()=>await (await fetch('manifest.webmanifest')).json());
  assert.equal(manifest.start_url,'./');assert.equal(manifest.scope,'./');assert.equal(manifest.display,'standalone');
  assert.deepEqual(manifest.icons.map(i=>[i.sizes,i.purpose]),[['192x192','any'],['512x512','any'],['512x512','maskable']]);
  for(const i of manifest.icons){const dimensions=await page.evaluate(async src=>{const bitmap=await createImageBitmap(await (await fetch(src)).blob());const size=[bitmap.width,bitmap.height];bitmap.close();return size;},i.src);assert.equal(dimensions.join('x'),i.sizes);}
  await context.setOffline(true);await page.reload();
  await page.locator('#offlineEntry').waitFor({state:'visible'});
  assert.equal(await page.locator('#offlineWeightLabel').innerText(),'Weight (kg)');
  await page.locator('#offlineExercise').fill('bench press');await page.locator('#offlineReps').fill('8');await page.locator('#offlineWeight').fill('40');
  await page.locator('#offlineSave').click();
  await page.waitForFunction(()=>document.querySelector('#offlinePending').textContent.includes('1 pending'));
  await page.locator('#offlineReps').fill('10');await page.locator('#offlineWeight').fill('42');
  await page.locator('#offlineSave').click();
  await page.waitForFunction(()=>document.querySelector('#offlinePending').textContent.includes('2 pending'));
  await page.locator('#offlineType').selectOption('timed');await page.locator('#offlineExercise').fill('treadmill');
  await page.locator('#offlineMinutes').fill('33');await page.locator('#offlineSeconds').fill('18');
  await page.locator('#offlineDistance').fill('5');await page.locator('#offlineSpeed').fill('9');
  await page.locator('#offlineSave').click();
  await page.waitForFunction(()=>document.querySelector('#offlinePending').textContent.includes('3 pending'));
  assert.equal(receipts.length,0,'No network or server writes offline');
  // A different tab can reopen the neutral shell on the opted-in device.
  await page.close();const reopened=await context.newPage();reopened.on('pageerror',e=>errors.push(e.message));
  await reopened.goto(url);await reopened.locator('#offlineEntry').waitFor({state:'visible'});
  await reopened.waitForFunction(()=>document.querySelector('#offlinePending').textContent.includes('3 pending'));
  // Account switched before reconnect; never replay the previous account's queue.
  account='f'.repeat(64);await context.setOffline(false);
  // Chromium's offline emulation does not reliably fire the OS online event
  // in a newly opened tab. The visible reconnect control is always available.
  if(await reopened.locator('#offlineReturn').isVisible())await reopened.locator('#offlineReturn').click().catch(()=>{});
  await reopened.locator('#visitStart').waitFor({state:'visible'});
  assert.equal(receipts.length,0);
  await context.setOffline(true);await reopened.reload();
  await reopened.waitForFunction(()=>document.querySelector('#offlineStatus').textContent.includes('disabled or has expired'));
  assert.equal(await reopened.locator('#offlineEntry').isVisible(),false);
  account=scope;rejectPending=true;await context.setOffline(false);
  if(await reopened.locator('#offlineReturn').isVisible())await reopened.locator('#offlineReturn').click().catch(()=>{});
  await reopened.locator('#liveSetSave').waitFor({state:'visible'});
  await reopened.waitForFunction(()=>document.querySelector('#liveSetStatus').textContent.includes('Visit changed elsewhere'));
  assert.equal(receipts.length,0,'Conflict stops the queue without acknowledging or deleting items');
  await reopened.locator('#liveQueueReview summary').click();
  assert.equal(await reopened.locator('#liveQueueRows li').count(),3);
  assert.match(await reopened.locator('#liveQueueRows').innerText(),/treadmill · 33m 18s · 5 km/);
  const downloadPromise=reopened.waitForEvent('download');
  await reopened.locator('#liveQueueDownload').click();
  const download=await downloadPromise,copy=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
  assert.equal(copy.format,'workout-tracker-pending-recovery');assert.equal(copy.operations.length,3);assert.equal(copy.operations[0].visit_date,today);assert.equal(copy.operations[2].request.entry.duration_seconds,18);
  assert.equal(receipts.length,0,'Recovery copy is read-only');
  rejectPending=false;await reopened.locator('#liveSetSave').click();
  await reopened.waitForFunction(()=>document.querySelector('#liveSetStatus').textContent==='Workout saved.'&&document.querySelector('#liveQueueCount').textContent==='');
  assert.deepEqual(receipts.slice(0,2).map(r=>r.set.source_weight.value),[40,42]);assert.equal(new Set(receipts.map(r=>r.operation_id)).size,3);assert.equal(receipts[2].entry.duration_minutes,33);
  assert.equal(records[0].sets_detail.length,2);assert.deepEqual(errors,[]);
  console.log('Passed real Chromium offline shell, cold reopen, static-only cache, cross-account isolation and FIFO replay.');
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve));}
})().catch(e=>{console.error(e);process.exitCode=1;});
