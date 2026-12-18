/* File Name: planner-browser.cjs
Author: Jason Lamb (with help from ChatGPT)
Description: Synthetic real mobile Chromium planner regression.
Revision: 1.0.0 | Created 2026-12-18 | Modified 2026-12-18 */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const root=path.join(__dirname,'..'),source=fs.readFileSync(path.join(root,'index.php'),'utf8');
const html=source.slice(source.indexOf('<html')).replace(/<\?=[\s\S]*?\?>/g,'#');
const base='http://localhost:8766/';
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  const visitId='a'.repeat(24),scope='b'.repeat(64),day='2026-12-18',now=Math.floor(Date.now()/1000);
  const visit={id:visitId,revision:1,date:day,home_workout:false,status:'active',started_at:now-200,last_activity:now-1,
   activity_at:now-1,running_since:now-200,elapsed_seconds:0,ended_at:null,server_now:now,stale:false,idle_seconds:7200,history:[]};
  const item={id:'e'.repeat(24),original:'chest press',exercise:'chest press',status:'pending',effort:'',reason:'',note:'',
   kind:'weighted',target:{sets:2,reps:8,weight_lb:null},preferred:1,effective:0,explanation:'Choose a comfortable load.',prior:[],caution:false};
  const settings={duration:30,weekly_goal:3,intensity:1,lookback:3,excluded_weekdays:[],excluded_dates:[],excluded_equipment:[],partial:'ask',exercise_intensity:[],restrictions:''};
  const card={id:'c'.repeat(24),template:'b',name:'Upper body + cardio',not_before:null,carry:[],preview:{items:[item],omitted:[],estimated_minutes:7}};
  const catalog={'chest press':{kind:'weighted',group:'push',equipment:'chest press machine'},'wall push up':{kind:'bodyweight',group:'push',equipment:'none'}};
  const planner={revision:0,settings,queue:[card],active:null,can_start:true,open_visit:visitId,agenda:[{date:day,template:'b',name:card.name,card_id:card.id}],catalog,history:[],history_count:0};
  let account=scope,writes=0;const records=[];
  await page.route(base+'**',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.searchParams.has('api')){
    if(req.method()==='GET')return route.fulfill({json:{account_scope:account,csrf:'synthetic',entries:account===scope?records:[],visits:account===scope?[visit]:[],membership:null,
     planner:account===scope?planner:{...planner,revision:0,active:null,history:[],history_count:0,open_visit:null,can_start:false,settings:{...settings,restrictions:''}},ai_available:false,backup_available:true}});
    const form=await new Request(req.url(),{method:'POST',headers:req.headers(),body:req.postDataBuffer()}).formData();
    assert.equal(form.get('action'),'planner_action');assert.equal(form.get('account_scope'),scope);
    const p=JSON.parse(form.get('planner'));assert.equal(p.revision,planner.revision);assert.match(p.today,/^\d{4}-\d{2}-\d{2}$/);
    writes++;
    if(p.transition==='start'){
     assert.equal(p.card_id,card.id);assert.equal(p.visit_id,visitId);assert.equal(p.duration,15);
     planner.active={id:card.id,template:'b',date:day,visit_id:visitId,visit_status:'active',home:false,duration:p.duration,estimated_minutes:7,
      items:[{...item,actual:{entry_ids:[],sets:0,seconds:0},alternatives:['wall push up']}],omitted:[]};
     planner.queue=[];planner.can_start=false;
    }else if(p.transition==='item'){
     assert.equal(p.status,'done');assert.equal(p.effort,'easy');assert.equal(p.item_id,item.id);
     planner.active.items[0].status=p.status;planner.active.items[0].effort=p.effort;
    }else if(p.transition==='finish'){
     assert.equal(p.partial,'advance');
     planner.history=[{...planner.active,status:'completed'}];planner.history_count=1;planner.active=null;planner.queue=[card];
    }else if(p.transition==='settings'){
     assert.equal(p.settings.duration,45);assert.equal(p.settings.weekly_goal,4);
     planner.settings=p.settings;
    }else assert.fail('Unexpected action: '+p.transition);
    planner.revision++;return route.fulfill({json:{saved:true}});
   }
   if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html>'+html});
   const filename=path.basename(url.pathname);
   if(!/^[a-z-]+\.(js|css)$/.test(filename))return route.fulfill({status:404,body:''});
   return route.fulfill({contentType:filename.endsWith('.js')?'application/javascript':'text/css',body:fs.readFileSync(path.join(root,filename),'utf8')});
  });
  await page.goto(base);await page.locator('#plannerPanel').waitFor({state:'visible'});
  assert.deepEqual(errors,[],'No initial rendering errors');
  assert.match(await page.locator('#plannerBody').innerText(),/Next recommended workout/);
  console.log('Initial planner panel rendered.');
  await page.getByLabel('Visit time budget',{exact:true}).selectOption('15');
  await page.getByRole('button',{name:'Start this plan',exact:true}).click();
  await page.locator('.planner-active').waitFor({state:'visible'});
  assert.match(await page.locator('.planner-active').innerText(),/15 min budget/);
  await page.getByRole('button',{name:'Log actual set',exact:true}).click();
  assert.equal(await page.locator('#liveSetExercise').inputValue(),'chest press');
  assert.equal(await page.locator('#liveSetReps').inputValue(),'','Planned reps never recorded as actual');
  assert.equal(await page.locator('#liveSetWeight').inputValue(),'','Planned weight never recorded as actual');
  planner.active.items[0].actual={entry_ids:['x'],sets:2,seconds:0};
  await page.locator('#plannerReload').click();
  await page.waitForFunction(()=>document.querySelector('.planner-active').textContent.includes('Recorded: 2 sets'));
  await page.getByLabel('Outcome for chest press').selectOption('done');
  await page.getByLabel('Effort for chest press').selectOption('easy');
  await page.getByRole('button',{name:'Save exercise outcome',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#plannerMessage').textContent==='Planner saved.');
  await page.getByLabel('If incomplete',{exact:true}).selectOption('advance');
  page.once('dialog',d=>d.accept());
  await page.getByRole('button',{name:'Finish plan',exact:true}).click();
  await page.locator('.planner-active').waitFor({state:'detached'});
  await page.getByText('Planner preferences',{exact:true}).click();
  await page.getByLabel('Preferred visit duration',{exact:true}).selectOption('45');
  await page.getByLabel('Weekly workout days',{exact:true}).selectOption('4');
  await page.getByRole('button',{name:'Save planner preferences',exact:true}).click();
  await page.waitForFunction(()=>document.querySelector('#plannerMessage').textContent==='Planner saved.');
  assert.equal(writes,4);
  await page.getByText('Planner preferences',{exact:true}).click();
  await page.getByText('Per-exercise intensity',{exact:true}).click();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'Mobile planner must not overflow');
  account='f'.repeat(64);await page.reload();
  await page.locator('#plannerPanel').waitFor({state:'visible'});
  assert.equal(await page.locator('.planner-active').count(),0);
  assert.deepEqual(errors,[],'No unhandled browser errors');
  console.log('Passed real mobile Chromium planner start, actual-only logging shortcut, outcome, finish, preferences, account switch and layout.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
