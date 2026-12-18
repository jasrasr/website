/* File Name: dashboard-browser.cjs
Author: Jason Lamb (with help from ChatGPT)
Description: Real mobile Chromium dashboard layout and measurement workflow with synthetic data.
Revision: 1.0.0 | Created 2026-12-18 | Modified 2026-12-18 */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'index.php'),'utf8');
const html=source.slice(source.indexOf('<html')).replace(/<\?=[\s\S]*?\?>/g,'#'),base='http://localhost:8767/';
const defaults=()=>({schema:1,revision:0,layout:['planner','recap','stats','attendance','membership','measurements','progress'].map(id=>({id,visible:true})),units:'us',profile:{birth_date:null,height:null},measurements:[]});
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:2,hasTouch:true});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const scope='c'.repeat(64);let account=scope,dashboard=defaults(),writes=0,importWrites=0,importPreviews=0;
  const today=new Date().toISOString().slice(0,10);
  const data=[{id:'a'.repeat(24),_revision:'d'.repeat(64),date:today,exercise:'bike',duration_minutes:20,distance_miles:2/1.609344,source_units:{distance_miles:{value:2,unit:'km'}},session_id:'b'.repeat(24)}];
  await page.route(base+'**',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.searchParams.has('api')){
    if(req.method()==='GET')return route.fulfill({json:{account_scope:account,csrf:'synthetic',entries:account===scope?data.filter(r=>!r.deleted_at):[],deleted_entries:account===scope?data.filter(r=>r.deleted_at):[],visits:[],
     dashboard:account===scope?dashboard:defaults(),membership:null,ai_available:false,backup_available:true}});
    const form=await new Request(req.url(),{method:'POST',headers:req.headers(),body:req.postDataBuffer()}).formData();
    assert.equal(form.get('account_scope'),scope);
    const action=form.get('action');
    if(action==='preview_import'){
     importPreviews++;assert.equal(form.get('mode'),'merge');assert.deepEqual(JSON.parse(form.get('document')),{schemaVersion:1,records:[]});
     return route.fulfill({json:{can_commit:true,token:'preview-token',summary:{workouts:{existing:1,incoming:0,new:0,duplicates:0,conflicts:0,removed:0,final:1,conflict_ids:[]}}}});
    }
    if(action==='commit_import'){
     importWrites++;assert.equal(form.get('mode'),'merge');assert.equal(form.get('confirmation'),'MERGE');assert.equal(form.get('preview_token'),'preview-token');
     return route.fulfill({json:{saved:true,unchanged:true,backup_id:null}});
    }
    if(action==='delete_entry'||action==='restore_entry'){
     assert.equal(form.get('entry_id'),data[0].id);assert.equal(form.get('expected_revision'),data[0]._revision);
     if(action==='delete_entry')data[0].deleted_at=new Date().toISOString();else data[0].deleted_at=null;
     return route.fulfill({json:{saved:true}});
    }
    assert.equal(action,'dashboard_action');
    const i=JSON.parse(form.get('dashboard'));assert.equal(i.revision,dashboard.revision);writes++;
    if(i.transition==='layout'){dashboard.layout=i.layout;dashboard.units=i.units;}
    else if(i.transition==='profile'){dashboard.profile=i.profile;}
    else if(i.transition==='add_measurement'){dashboard.measurements.push({id:'f'.repeat(24),created_at:new Date().toISOString(),deleted_at:null,history:[],...i.measurement});}
    else if(i.transition==='delete_measurement'){dashboard.measurements[0].deleted_at=new Date().toISOString();}
    else if(i.transition==='restore_measurement'){dashboard.measurements[0].deleted_at=null;}
    else assert.fail('Unexpected action '+i.transition);
    dashboard.revision++;return route.fulfill({json:{saved:true}});
   }
   if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'+html});
   const file=path.basename(url.pathname);if(!/^[a-z-]+\.(js|css)$/.test(file))return route.fulfill({status:404,body:''});
   return route.fulfill({contentType:file.endsWith('.js')?'application/javascript':'text/css',body:fs.readFileSync(path.join(root,file),'utf8')});
  });
  await page.goto(base);await page.locator('#dashboardControls').waitFor({state:'visible'});
  await page.locator('#recapPanel').waitFor({state:'visible'});assert.match(await page.locator('#recapBody').innerText(),/Recorded minutes/);
  await page.getByText('Customize dashboard',{exact:true}).click();
  await page.getByLabel('Move Weekly recap up',{exact:true}).click();
  await page.getByLabel('Show Workout totals',{exact:true}).uncheck();
  await page.getByLabel('Dashboard display units',{exact:true}).selectOption('metric');
  await page.getByRole('button',{name:'Save layout and units',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#dashboardMessage').textContent==='Dashboard saved.');
  assert.equal(await page.locator('#workoutTotals').isVisible(),false);
  assert.equal(await page.locator('#dashboardCards').evaluate(n=>n.firstElementChild.id),'recapPanel');
  assert.equal(await page.locator('#visitStart').isVisible(),true);
  assert.equal(await page.locator('#milesLabel').innerText(),'Total kilometers');
  assert.equal(await page.locator('#miles').innerText(),'2.00');
  assert.equal(await page.locator('#manualForm [name="distance_miles"]').locator('..').locator('span').textContent(),'Distance (km)');
  assert.equal(await page.locator('#liveSetWeight').locator('..').locator('span').textContent(),'Weight (kg)');
  await page.getByText('Private profile',{exact:true}).click();
  await page.getByLabel('Date of birth',{exact:true}).fill('1980-01-01');
  await page.getByLabel('Height',{exact:true}).fill('178');
  await page.getByRole('button',{name:'Save profile',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#measurementStatus').textContent==='Dashboard saved.');
  await page.getByLabel('Body weight',{exact:true}).fill('90');
  await page.getByRole('button',{name:'Save measurement',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#measurementStatus').textContent==='Dashboard saved.');
  assert.match(await page.locator('#measurementBody').innerText(),/90 kg/);
  assert.equal(await page.locator('.measurement-chart canvas').count(),2);
  await page.getByText('Measurement history',{exact:true}).click();
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Delete',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#measurementStatus').textContent==='Dashboard saved.');
  assert.equal(await page.locator('.measurement-chart canvas').count(),0);
  await page.getByText('Recoverable deleted measurements',{exact:true}).click();
  await page.getByRole('button',{name:/Restore /}).click();
  await page.waitForFunction(()=>document.querySelector('#measurementStatus').textContent==='Dashboard saved.');
  assert.equal(await page.locator('.measurement-chart canvas').count(),2);assert.equal(writes,5);
  await page.getByRole('button',{name:/View bike details/}).click();
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Delete exercise',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#historyVisibilityStatus').textContent.includes('recoverable history'));
  assert.equal(await page.locator('#count').innerText(),'0');
  await page.getByText('Recoverable deleted exercises',{exact:true}).click();
  await page.getByRole('button',{name:'Restore exercise',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#historyVisibilityStatus').textContent==='Exercise restored.');
  assert.equal(await page.locator('#count').innerText(),'1');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'No horizontal mobile scrolling');
  await page.locator('#importPanel summary').click();
  await page.locator('#importFile').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from('{"schemaVersion":1,"records":[]}')});
  await page.locator('#importPreview').click();
  await page.waitForFunction(()=>document.querySelector('#importStatus').textContent.includes('No data has changed'));
  assert.equal(importPreviews,1);assert.equal(importWrites,0);assert.equal(await page.locator('#importCommit').isDisabled(),true);
  await page.locator('#importConfirmation').fill('MERGE');
  await page.locator('#importMode').selectOption('replace');
  assert.equal(await page.locator('#importCommitForm').isVisible(),false,'Changing mode invalidates preview');
  await page.locator('#importMode').selectOption('merge');await page.locator('#importPreview').click();
  await page.waitForFunction(()=>document.querySelector('#importStatus').textContent.includes('No data has changed'));
  await page.locator('#importConfirmation').fill('MERGE');await page.locator('#importCommit').click();
  await page.waitForFunction(()=>document.querySelector('#importStatus').textContent.includes('Nothing changed'));
  assert.equal(importWrites,1);assert.equal(importPreviews,2);
  account='d'.repeat(64);await page.reload();await page.locator('#dashboardControls').waitFor({state:'visible'});
  assert.equal(await page.locator('#workoutTotals').isVisible(),true);
  assert.equal(await page.locator('.measurement-chart').count(),0);
  assert.deepEqual(errors,[]);
  console.log('Passed real mobile Chromium dashboard ordering, hiding, units, private measurement and exercise delete/restore, account switch and layout.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
