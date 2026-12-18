/* File Name: ai-browser.cjs
Author: Jason Lamb (with help from ChatGPT)
Description: Mobile Chromium AI settings, explicit consent, cost order and account isolation.
Revision: 1.0.0 | Created/modified 2026-12-18 */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'index.php'),'utf8');
const html=source.slice(source.indexOf('<html')).replace(/<\?=[\s\S]*?\?>/g,'#'),base='http://localhost:8768/';
const scope='a'.repeat(64),other='b'.repeat(64),key='synthetic-browser-secret-5678',selection={mode:'personal',provider:'openai',model:'test-cheap'};
const blank=()=>({revision:0,selection:null,providers:{openai:{configured:false}},https:true,encrypted_storage_available:true,configured_shared:null,shared_grant:null,approval_requests:[],admin:false,available:false,usage:[]});
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  let account=scope,state=blank(),actions=[];
  await page.route(base+'**',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.searchParams.has('api')){
    if(req.method()==='GET')return route.fulfill({json:{account_scope:account,csrf:'synthetic',entries:[],deleted_entries:[],visits:[],ai:account===scope?state:blank(),ai_available:account===scope&&state.available,backup_available:false}});
    const form=await new Request(req.url(),{method:'POST',headers:req.headers(),body:req.postDataBuffer()}).formData();
    const action=form.get('action');actions.push(action);assert.equal(form.get('account_scope'),scope);assert.equal(form.get('csrf'),'synthetic');
    if(action==='parse_ai'){
     const ctx=JSON.parse(form.get('ai_context'));assert.equal(ctx.consent,true);assert.equal(ctx.revision,state.revision);assert.deepEqual(ctx.selection,selection);
     assert.equal(form.get('note'),'bike 15 minutes');return route.fulfill({json:{suggestions:[{exercise:'bike',date:form.get('today'),duration_minutes:15}]}});
    }
    const i=JSON.parse(form.get('ai_input'));assert.equal(i.revision,state.revision);
    if(action==='ai_settings'){
     if(i.action==='save_key'){assert.equal(i.key,key);state.providers.openai={configured:true,last_four:'5678'};}
     else if(i.action==='select_personal'){assert.equal(i.model,selection.model);state.selection=selection;state.available=true;}
     else assert.fail('Unexpected settings action');
     state.revision++;return route.fulfill({json:{ai:state}});
    }
    if(action==='ai_models'){assert.equal(i.consent,true);state.revision++;return route.fulfill({json:{ai:state,models:[{id:'test-expensive',estimated_usd:0.02},{id:'test-unknown',estimated_usd:null},{id:'test-cheap',estimated_usd:0.0001}],next_cursor:null}});}
    if(action==='ai_test'){assert.equal(i.consent,true);assert.deepEqual(i.selection,selection);return route.fulfill({json:{ai:state,tested:true}});}
    if(action==='ai_coach_preview'){assert.equal(i.question,'How am I doing?');return route.fulfill({json:{preview:{exercises:[{exercise:'bike',active_days:3}],question:i.question},preview_hash:'preview-synthetic'}});}
    if(action==='ai_coach'){assert.deepEqual(i.selection,selection);assert.equal(i.preview_hash,'preview-synthetic');assert.equal(i.consent,true);return route.fulfill({json:{ai:state,answer:'<img src=x onerror=alert(1)> Consider easy recovery.'}});}
    assert.fail('Unexpected action '+action);
   }
   if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'+html});
   const file=path.basename(url.pathname);if(!/^[a-z-]+\.(js|css)$/.test(file))return route.fulfill({status:404,body:''});
   return route.fulfill({contentType:file.endsWith('.js')?'application/javascript':'text/css',body:fs.readFileSync(path.join(root,file),'utf8')});
  });
  await page.goto(base);await page.locator('#aiPanel').waitFor({state:'visible'});await page.locator('#aiTitle').click();
  assert.equal(actions.length,0);assert.equal(await page.locator('#aiTest').isDisabled(),true);
  await page.locator('#aiKey').fill(key);await page.locator('#aiSaveKey').click();await page.waitForFunction(()=>document.querySelector('#aiStatus').textContent==='AI settings updated.');
  assert.equal(await page.locator('#aiKey').inputValue(),'');assert.equal(await page.locator('#aiTest').isDisabled(),true);
  page.once('dialog',d=>d.dismiss());await page.locator('#aiListModels').click();assert.equal(actions.length,1);
  page.once('dialog',d=>d.accept());await page.locator('#aiListModels').click();await page.waitForFunction(()=>document.querySelector('#aiDiscoveredModels').options.length===4);
  assert.deepEqual(await page.locator('#aiDiscoveredModels option').evaluateAll(n=>n.map(x=>x.value)),['','test-cheap','test-expensive','test-unknown']);
  await page.locator('#aiDiscoveredModels').selectOption('test-cheap');await page.locator('#aiSelectPersonal').click();await page.waitForFunction(()=>!document.querySelector('#aiTest').disabled);
  page.once('dialog',d=>d.accept());await page.locator('#aiTest').click();await page.waitForFunction(()=>document.querySelector('#aiStatus').textContent.includes('Connection test succeeded'));
  await page.locator('#note').fill('bike 15 minutes');
  page.once('dialog',d=>d.dismiss());await page.locator('#aiParseBtn').click();assert.equal(actions.filter(x=>x==='parse_ai').length,0);
  page.once('dialog',d=>d.accept());await page.locator('#aiParseBtn').click();await page.locator('#review').waitFor({state:'visible'});
  assert.equal(actions.filter(x=>x==='parse_ai').length,1);
  await page.locator('#aiCoachQuestion').fill('How am I doing?');await page.locator('#aiCoachPreview').click();await page.locator('#aiCoachData').waitFor({state:'visible'});
  assert.equal(actions.filter(x=>x==='ai_coach').length,0);
  await page.locator('#aiCoachQuestion').fill('Different');assert.equal(await page.locator('#aiCoachSend').isDisabled(),true);
  await page.locator('#aiCoachQuestion').fill('How am I doing?');await page.locator('#aiCoachPreview').click();await page.locator('#aiCoachData').waitFor({state:'visible'});
  page.once('dialog',d=>d.dismiss());await page.locator('#aiCoachSend').click();assert.equal(actions.filter(x=>x==='ai_coach').length,0);
  page.once('dialog',d=>d.accept());await page.locator('#aiCoachSend').click();await page.locator('#aiCoachAnswer').waitFor({state:'visible'});
  assert.match(await page.locator('#aiCoachAnswer').textContent(),/<img/);assert.equal(await page.locator('#aiCoachAnswer img').count(),0);
  assert.equal(await page.evaluate(k=>JSON.stringify({...localStorage,...sessionStorage}).includes(k),key),false);
  await page.locator('#entryTag').fill('private draft tag');
  account=other;await page.locator('#aiReload').click();await page.waitForFunction(()=>document.querySelector('#aiSelection').textContent.startsWith('Disabled'));
  assert.equal(await page.locator('#aiCoachQuestion').inputValue(),'');assert.equal(await page.locator('#aiCoachAnswer').isVisible(),false);
  assert.equal(await page.locator('#note').inputValue(),'');assert.equal(await page.locator('#entryTag').inputValue(),'');assert.equal(await page.locator('#review').isVisible(),false);assert.equal(await page.locator('#reviewList').count(),1);assert.equal(await page.locator('#reviewList .review-card').count(),0);
  assert.equal(await page.locator('#aiParseBtn').isDisabled(),true);
  await page.setViewportSize({width:320,height:700});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal overflow on narrow phone');
  for(const id of ['#aiSettings > summary','#aiProvider','#aiKey','#aiSaveKey','#aiListModels','#aiSelectPersonal','#aiCoachPreview','#aiCoachSend','#aiParseBtn']){
   const box=await page.locator(id).boundingBox();assert.ok(box&&box.height>=47.5,id+' 48px touch target');
  }
  await page.keyboard.press('Tab');await page.locator('#aiSaveKey').focus();
  assert.equal(await page.locator('#aiSaveKey').evaluate(n=>getComputedStyle(n).outlineStyle),'solid','Visible keyboard focus');
  assert.deepEqual(errors,[]);
  console.log('Mobile AI settings, cost ranking and explicit preview/consent passed.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
