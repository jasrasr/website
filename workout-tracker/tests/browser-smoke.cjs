/* File Name: browser-smoke.cjs
Author: Jason Lamb (with help from ChatGPT)
Description: Real Chromium mobile-size browser regression with entirely synthetic API responses.
Revision: 1.0.0 | Created/modified 2026-12-18 */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..');
const source=fs.readFileSync(path.join(root,'index.php'),'utf8');
const html=source.slice(source.indexOf('<html')).replace(/<\?=[\s\S]*?\?>/g,'#');
const base='http://localhost:8765/';
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2,timezoneId:'America/New_York'});
  const page=await context.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  const id='a'.repeat(24),entryId='b'.repeat(24),revision='c'.repeat(64),scope='d'.repeat(64);
  const now=Math.floor(Date.now()/1000),day='2026-12-18';
  const visit={id,revision:1,date:day,home_workout:false,status:'active',started_at:now-300,last_activity:now-30,
   activity_at:now-30,running_since:now-300,elapsed_seconds:0,ended_at:null,server_now:now,stale:false,idle_seconds:7200,history:[]};
  const empty={...visit,id:'e'.repeat(24),status:'finished',started_at:now-5000,ended_at:now-4000,running_since:null,elapsed_seconds:1000};
  const records=[],receipts=new Map();let writes=0,loseResponse=true,account=scope;
  await page.route(base+'**',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.searchParams.has('api')){
    if(req.method()==='GET'){
     const member=account===scope;
     return route.fulfill({json:{account_scope:account,csrf:'synthetic',entries:member?records:[],visits:member?[visit,empty]:[],membership:null,ai_available:false,backup_available:true}});
    }
    const form=await new Request(req.url(),{method:'POST',headers:req.headers(),body:req.postDataBuffer()}).formData();
    assert.equal(form.get('account_scope'),account,'Every queued request is bound to current account');
    assert.equal(account,scope,'No previous account outbox request may reach new account');
    const action=form.get('action'),input=JSON.parse(form.get('set'));
    assert(['log_live_set','correct_live_set'].includes(action));
    writes++;
    const duplicate=receipts.has(input.operation_id);
    if(duplicate)assert.deepEqual(input,receipts.get(input.operation_id),'Exact payload replay');
    else{
     receipts.set(input.operation_id,input);
     if(!records.length)records.push({id:entryId,_revision:revision,session_id:entryId,visit_id:id,date:day,exercise:'bench press',
      live_strength:true,home_workout:false,sets_detail:[],tag:'',live_rest_seconds:120,live_rest_at:now});
     const entry=records[0];
     if(action==='correct_live_set')entry.sets_detail[input.set_index]=input.set;
     else entry.sets_detail.push(input.set);
    }
    if(loseResponse){loseResponse=false;return route.abort('failed');}
    return route.fulfill({json:{entry:records[0],duplicate}});
   }
   if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'+html});
   const name=path.basename(url.pathname);
   if(!/^[a-z-]+\.(js|css)$/.test(name))return route.fulfill({status:404,body:''});
   return route.fulfill({contentType:name.endsWith('.js')?'application/javascript':'text/css',body:fs.readFileSync(path.join(root,name),'utf8')});
  });
  await page.goto(base);await page.locator('#liveSetSave').waitFor({state:'visible'});
  await page.waitForFunction(()=>document.querySelector('#liveSetSave').disabled===false);
  await page.locator('#liveSetExercise').fill('bench press');
  await page.locator('#liveSetReps').fill('10');
  await page.locator('#liveSetWeight').fill('75');
  await page.locator('#liveSetRest').fill('120');
  await page.locator('#liveSetSave').click();
  await page.waitForFunction(()=>document.querySelector('#liveSetSave').textContent==='Retry same set');
  assert.equal(records[0].sets_detail.length,1);
  await page.reload();
  await page.waitForFunction(()=>document.querySelector('#liveSetStatus').textContent.includes('no duplicate'));
  assert.equal(records[0].sets_detail.length,1);assert.equal(writes,2);
  // New account cannot see the old account's pending receipt, including after reload.
  loseResponse=true;
  await page.locator('#liveSetExercise').fill('bench press');
  await page.locator('#liveSetReps').fill('8');
  await page.locator('#liveSetWeight').fill('80');
  await page.locator('#liveSetSave').click();
  await page.waitForFunction(()=>document.querySelector('#liveSetSave').textContent==='Retry same set');
  await page.locator('#liveQueueToggle').click();await page.locator('#liveSetReps').fill('9');await page.locator('#liveSetWeight').fill('77');
  await page.locator('#liveQueueAdd').click();
  await page.waitForFunction(()=>document.querySelector('#liveQueueCount').textContent.includes('2 pending'));
  assert.equal(records[0].sets_detail.length,2,'Queued additional set is not yet in server history');
  assert.equal(writes,3,'Queue append makes no network write');
  account='f'.repeat(64);await page.reload();
  await page.waitForFunction(()=>document.querySelector('#visitState').textContent==='Ready');
  assert.equal(writes,3);assert.equal(await page.locator('#liveSetsPanel').isVisible(),false);
  account=scope;await page.reload();
  await page.waitForFunction(()=>document.querySelector('#liveSetStatus').textContent==='Set saved.'&&document.querySelector('#liveQueueCount').textContent==='');
  assert.equal(writes,5);assert.equal(records[0].sets_detail.length,3);
  assert.equal(records[0].sets_detail[2].weight_lb,77,'Queued set replayed after first receipt in FIFO order');
  await page.locator('#liveSetCorrections summary').click();
  await page.locator('#liveSetEditRows input[type=number]').first().fill('12');
  await page.locator('#liveSetEditRows input[type=number]').first().blur();
  await page.waitForFunction(()=>document.querySelector('#liveSetStatus').textContent.includes('Set correction saved'));
  assert.equal(records[0].sets_detail[0].reps,12);assert.equal(records[0].sets_detail.length,3);
  assert.equal(await page.locator('.history-visit-group').count(),2,'Empty recorded visit visible alongside exercise group');
  await page.locator('#visitCorrection summary').click();
  await page.locator('#visitManual summary').click();
  await page.locator('#visitRegroup summary').click();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'Mobile layout must not overflow');
  assert.deepEqual(errors,[],'No unhandled browser errors');
  console.log('Passed real mobile-size Chromium, IndexedDB reload recovery, account switch, inline correction, grouped history and horizontal layout.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
