/* File Name: live-sets.js
Author: Jason Lamb (with help from ChatGPT)
Description: Immediate set logging, audited inline correction, rest defaults and persistent exact retries.
Revision: 1.2.0 | Created/modified 2026-12-18 */
'use strict';
const WorkoutLiveSets=(()=>{
 function values(reps,weight,note){
  const count=Number(reps),load=weight.trim()===''?null:Number(weight);
  if(!Number.isInteger(count)||count<1||count>1000)throw Error('Enter 1–1000 repetitions.');
  if(load!==null&&(!Number.isFinite(load)||load<0||load>10000))throw Error('Enter a valid weight or leave it blank.');
  if(note.length>120)throw Error('Set note must be 120 characters or fewer.');
  return {reps:count,weight_lb:load,note:note.trim()};
 }
 function request(visitId,operationId,exercise,reps,weight,note,time,offset,rest){
  const name=exercise.trim().toLowerCase();
  if(!/^[a-z0-9][a-z0-9 _-]{1,79}$/.test(name))throw Error('Enter an exercise name of 2–80 characters.');
  const result={visit_id:visitId,operation_id:operationId,exercise:name,time_local:time,utc_offset:offset,set:values(reps,weight,note)};
  if(rest!==undefined){
   const n=Number(rest);
   if(!Number.isInteger(n)||n<15||n>600)throw Error('Rest must be 15–600 whole seconds.');
   result.rest_seconds=n;
  }
  return result;
 }
 function correction(entry,index,operation,reps,weight,note){
  return {visit_id:entry.visit_id,entry_id:entry.id,expected_revision:entry._revision,set_index:index,operation_id:operation,set:values(reps,weight,note)};
 }
 function summaries(entries,visitId){
  return entries.filter(e=>e.visit_id===visitId&&e.live_strength===true&&!e.deleted_at)
   .map(e=>({exercise:e.exercise,sets:Array.isArray(e.sets_detail)?e.sets_detail.length:0}));
 }
 function restDefault(entries,name){
  const matching=entries.filter(e=>e.exercise===name.trim().toLowerCase()&&Number.isInteger(e.live_rest_seconds)&&e.live_rest_seconds>=15&&e.live_rest_seconds<=600&&!e.deleted_at);
  return matching.reduce((last,e)=>!last||(e.live_rest_at??0)>=(last.live_rest_at??0)?e:last,null)?.live_rest_seconds??90;
 }
 return {request,correction,summaries,restDefault};
})();
if(typeof module==='object'&&module.exports)module.exports=WorkoutLiveSets;
const WorkoutLiveSetsUI=(()=>{
 let current=null,pending=null,busy=false,send=null,refresh=null,rows=[],scope=null,recovering=false,reconnect=false,queueMode=false,pendingCount=0,durable=false;
 const el=id=>document.getElementById(id);
 const fieldIds=['liveSetExercise','liveSetReps','liveSetWeight','liveSetNote','liveSetAutoRest','liveSetRest'];
 const outbox=()=>typeof WorkoutOutbox!=='undefined'&&scope?WorkoutOutbox:null;
 const op=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
 function restPreset(){el('liveSetRest').value=String(WorkoutLiveSets.restDefault(rows,el('liveSetExercise').value));}
 function editFields(entry,index,set){
  const box=document.createElement('div');box.className='live-set-edit';
  const title=document.createElement('strong');title.textContent=entry.exercise+' · Set '+(index+1);box.append(title);
  const controls=[];
  for(const [label,type,value,min,max,step] of [['Reps','number',set.reps,1,1000,1],['Weight (lb)','number',set.weight_lb,0,10000,.001],['Note','text',set.note??'',null,null,null]]){
   const wrap=document.createElement('label');wrap.className='field';
   const caption=document.createElement('span');caption.textContent=label;
   const input=document.createElement('input');input.type=type;input.value=String(value??'');input.disabled=busy||!!pending||recovering;
   if(type==='number'){input.min=String(min);input.max=String(max);input.step=String(step);input.inputMode=step===1?'numeric':'decimal';}else input.maxLength=120;
   if(controls.length===1&&typeof WorkoutUnits!=='undefined')WorkoutUnits.bind(input,'weight_lb',caption,set.weight_lb,set.source_weight,10000);
   controls.push(input);wrap.append(caption,input);box.append(wrap);
  }
  for(const control of controls)control.addEventListener('change',()=>{
   if(busy||pending||recovering)return;
   try{
    const weight=typeof WorkoutUnits!=='undefined'?WorkoutUnits.read(controls[1]):null;
    const request=WorkoutLiveSets.correction(entry,index,op(),controls[0].value,weight?String(weight.value??''):controls[1].value,controls[2].value);
    if(weight?.source)request.set.source_weight=weight.source;
    const old={reps:Number(set.reps),weight_lb:set.weight_lb==null?null:Number(set.weight_lb),note:set.note??'',...(set.source_weight?{source_weight:set.source_weight}:{})};
    if(JSON.stringify(request.set)===JSON.stringify(old))return;
    submit({kind:'correct_live_set',request,autoRest:false});
   }catch(e){el('liveSetStatus').textContent=e.message;render();}
  });
  return box;
 }
 function render(){
  el('liveSetsPanel').hidden=!current&&!pending;
  const queueAllowed=!!pending&&!!current&&current.status!=='finished'&&pending.request.visit_id===current.id&&durable&&pendingCount<100;
  if(!queueAllowed)queueMode=false;
  for(const id of fieldIds)el(id).disabled=busy||recovering||(!!pending&&!queueMode);
  if(el('liveQueueToggle')){
   el('liveQueueToggle').hidden=!queueAllowed||busy||recovering;
   el('liveQueueToggle').textContent=queueMode?'Cancel additional set':'Queue another set';
   el('liveQueueAdd').hidden=!queueMode;el('liveQueueAdd').disabled=busy||recovering;
   el('liveQueueCount').textContent=pendingCount>0?pendingCount+' pending workout operation'+(pendingCount===1?'':'s')+' — saved sets shown separately.':'';
  }
  if(el('liveQueueHead')){
   const r=pending?.request;let info='';
   if(r){
    const fmt=(key,n)=>n==null?'':typeof WorkoutUnits!=='undefined'?WorkoutUnits.format(key,n):String(n);
    if(pending.kind==='log_offline_exercise'){
     const e=r.entry;info=r.exercise+' · '+(e.duration_minutes||0)+'m '+(e.duration_seconds||0)+'s'+(e.distance_miles==null?'':' · '+fmt('distance_miles',e.distance_miles))+(e.speed_mph==null?'':' · '+fmt('speed_mph',e.speed_mph))+(e.notes?' · '+e.notes:'');
    }else if(r.set){info=(r.exercise||'Set correction')+' · '+r.set.reps+' reps'+(r.set.weight_lb==null?'':' · '+fmt('weight_lb',r.set.weight_lb))+(r.set.note?' · '+r.set.note:'');}
    if(r.visit_id!==current?.id)info+=' · Original visit unavailable or finished. Review saved history before manually recovering.';
   }
   el('liveQueueHead').textContent=info?'Next pending: '+info:'';
  }
  el('liveSetSave').disabled=busy||recovering||queueMode||(!current&&!pending);
  el('liveSetSave').textContent=busy?'Saving set…':recovering?'Checking pending set…':pending?(pending.kind==='log_offline_exercise'?'Retry queued workout':'Retry same set'):'Log set';
  el('liveSetDiscard').hidden=!pending||busy||recovering||queueMode;
  const list=el('liveSetSummary');list.replaceChildren();
  for(const summary of WorkoutLiveSets.summaries(rows,current?.id)){
   const li=document.createElement('li');li.textContent=summary.exercise+' · '+summary.sets+' saved set'+(summary.sets===1?'':'s');list.append(li);
  }
  const edits=el('liveSetEditRows');edits.replaceChildren();
  if(current&&!busy&&!pending&&!recovering&&el('liveSetCorrections').open){
   for(const entry of rows.filter(e=>e.visit_id===current.id&&e.live_strength===true&&e._revision&&!e.deleted_at)){
    (entry.sets_detail||[]).forEach((set,index)=>edits.append(editFields(entry,index,set)));
   }
  }
 }
 async function recover(account){
  const db=outbox();if(!db)return;
  recovering=true;render();
  try{
   const items=await db.list(account),saved=items[0];
   if(scope!==account)return;
   if(saved?.request?.operation_id&&['log_live_set','correct_live_set','log_offline_exercise'].includes(saved.kind)){
    pending=saved;pendingCount=items.length;durable=true;el('liveSetStatus').textContent='Recovering '+items.length+' unconfirmed set operation(s) from this account.';
   }
  }catch(e){if(scope===account)el('liveSetStatus').textContent='Browser recovery storage unavailable. Saves can still be retried while this tab stays open.';}
  finally{if(scope===account){recovering=false;render();if(pending)submit();}}
 }
 function load(data){
  const next=data.account_scope??null,changed=next!==scope;
  if(changed){scope=next;pending=null;pendingCount=0;durable=false;queueMode=false;recovering=false;busy=false;}
  current=Array.isArray(data.visits)?data.visits.find(v=>v.status!=='finished')||null:null;
  rows=data.entries||[];render();
  if(changed){restPreset();if(scope)recover(scope);}
  if(reconnect){reconnect=false;if(pending&&!busy&&!recovering)submit();}
 }
 function newSet(autoRest){
  const weight=typeof WorkoutUnits!=='undefined'?WorkoutUnits.read(el('liveSetWeight')):null;
  const request=WorkoutLiveSets.request(current.id,op(),el('liveSetExercise').value,el('liveSetReps').value,
   weight?String(weight.value??''):el('liveSetWeight').value,el('liveSetNote').value,localTime(),offset(),el('liveSetRest').value||'90');
  if(weight?.source)request.set.source_weight=weight.source;
  return {kind:'log_live_set',request,autoRest};
 }
 async function enqueue(){
  if(busy||recovering||!queueMode||!current||!pending||pending.request.visit_id!==current.id||!durable)return;
  const account=scope,db=outbox();if(!db)return;
  let record;try{record=newSet(false);}catch(e){el('liveSetStatus').textContent=e.message;return;}
  busy=true;render();
  try{
   const items=await db.enqueue(account,record);
   if(scope!==account)return;
   pending=items[0];pendingCount=items.length;queueMode=false;
   el('liveSetNote').value='';el('liveSetStatus').textContent='Set saved to this device’s offline queue, not yet saved on the server.';
  }catch(e){if(scope===account)el('liveSetStatus').textContent=e.message+' The additional set was not queued.';}
  finally{if(scope===account){busy=false;render();}}
 }
 async function submit(newRecord=null){

  if(busy||recovering||queueMode||(!current&&!pending))return;
  if(!pending){
   if(newRecord&&newRecord.kind==='correct_live_set')pending=newRecord;
   else {
    if(current.stale){el('liveSetStatus').textContent='Resume the forgotten visit first.';return;}
    try{
     pending=newSet(el('liveSetAutoRest').checked);
    }catch(e){el('liveSetStatus').textContent=e.message;return;}
   }
  }
  const account=scope,db=outbox();let record=pending,storageWarning='',continueQueue=false;
  busy=true;render();el('liveSetStatus').textContent='Saving set…';
  try{
   if(db){
    try{
     const claimed=await db.claim(account,record);
     if(scope!==account)return;
     const items=await db.list(account);if(scope!==account)return;pendingCount=items.length;durable=true;
     if(claimed.request.operation_id!==record.request.operation_id){
      pending=claimed;el('liveSetStatus').textContent='Another tab has an unconfirmed set. Retry it before logging a new one.';return;
     }
     record=claimed;pending=claimed;
    }catch(e){durable=false;storageWarning=' Browser recovery storage is unavailable; keep this tab open if the save fails.';}
   }
   const result=await send(record.request,record.kind,account);
   if(scope!==account)return;
   let nextItems=[];
   if(db)try{await db.clear(account,record.request.operation_id);nextItems=await db.list(account);}catch(e){storageWarning=' Saved on server; browser receipt may be retried safely.';}
   if(scope!==account)return;
   pending=nextItems[0]??null;pendingCount=nextItems.length;durable=!!pending;continueQueue=!!pending;
   const index=rows.findIndex(e=>e.id===result.entry.id);
   if(index<0)rows=[...rows,result.entry];else rows=rows.map((e,i)=>i===index?result.entry:e);
   if(record.kind==='log_live_set')el('liveSetNote').value='';
   el('liveSetStatus').textContent=(result.duplicate?(record.kind==='log_offline_exercise'?'Workout already saved — no duplicate added.':'Set already saved — no duplicate added.'):record.kind==='correct_live_set'?'Set correction saved.':record.kind==='log_offline_exercise'?'Workout saved.':'Set saved.')+storageWarning;
   if(record.autoRest&&current?.id===record.request.visit_id&&typeof WorkoutRestUI!=='undefined')WorkoutRestUI.startAfterSet(record.request.visit_id,record.request.rest_seconds);
   await refresh();
  }catch(e){
   if(scope===account)el('liveSetStatus').textContent=e.message+' Retry the same set to avoid a duplicate.'+storageWarning;
  }finally{if(scope===account){busy=false;render();if(continueQueue&&pending)setTimeout(()=>submit(),0);}}
 }
 function init(post,reload){
  send=post;refresh=reload;
  if(typeof WorkoutUnits!=='undefined'){const weight=el('liveSetWeight');WorkoutUnits.bind(weight,'weight_lb',weight.closest('label').querySelector('span'),null,null,10000);}
  el('liveSetForm').addEventListener('submit',event=>{event.preventDefault();if(queueMode)enqueue();else submit();});
  el('liveQueueToggle')?.addEventListener('click',()=>{queueMode=!queueMode;render();});
  el('liveQueueAdd')?.addEventListener('click',enqueue);
  el('liveSetExercise').addEventListener('change',restPreset);
  el('liveSetCorrections').addEventListener('toggle',render);
  el('liveSetDiscard').addEventListener('click',async()=>{
   if(!pending||busy)return;
   if(!window.confirm('Discard this retry? If the request reached the server, the set is already saved. Check refreshed history before logging it again.'))return;
   const account=scope,record=pending,db=outbox();busy=true;render();
   try{
    let nextItems=[];if(db){await db.clear(account,record.request.operation_id);nextItems=await db.list(account);}
    if(scope!==account)return;
    pending=nextItems[0]??null;pendingCount=nextItems.length;durable=!!pending;queueMode=false;
    el('liveSetStatus').textContent='First retry discarded. Check saved workout history before logging again.';
    await refresh();
   }catch(e){el('liveSetStatus').textContent='Could not discard recovery receipt. Retry or check browser storage.';}
   finally{if(scope===account){busy=false;render();}}
  });
  if(typeof window.addEventListener==='function')window.addEventListener('online',()=>{if(pending){reconnect=true;refresh();}});
  document.querySelector?.('.logout-form')?.addEventListener('submit',event=>{
   if((pending||busy||recovering)&&!window.confirm('A set may be unconfirmed. Sign out anyway? Pending browser recovery requires signing back into this same account.'))event.preventDefault();
  });
 }
 return {init,load};
})();
