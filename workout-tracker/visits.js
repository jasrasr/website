/* File Name: visits.js
Author: Jason Lamb (with help from ChatGPT)
Description: Server-backed visit controls, historical corrections and timestamp-based timer.
Revision: 1.3.0 | Created 2026-12-17 | Modified 2026-12-18 */
'use strict';
const WorkoutVisitClock=(()=>{
 function snapshot(v,now){
  if(!v)return {elapsed:0,stale:false};
  const stale=v.status==='active'&&now-v.activity_at>=(v.idle_seconds??7200);
  return {elapsed:v.status==='active'?v.elapsed_seconds+Math.max(0,(stale?v.activity_at:now)-v.running_since):v.elapsed_seconds,stale};
 }
 function format(seconds){const n=Math.max(0,Math.floor(seconds));return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,'0')).join(':');}
 function localStamp(seconds){
  const d=new Date(seconds*1000),pad=n=>String(n).padStart(2,'0');
  return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')+'T'+[pad(d.getHours()),pad(d.getMinutes()),pad(d.getSeconds())].join(':');
 }
 function parseLocalStamp(value){
  if(!/^20\d{2}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(value))throw Error('Enter valid local start and end times.');
  const full=value.length===16?value+':00':value;
  const seconds=new Date(full).getTime()/1000;
  if(!Number.isInteger(seconds)||localStamp(seconds)!==full)throw Error('Invalid local time (including daylight-saving time gaps).');
  return seconds;
 }
 function correction(visit,start,end,minutes,home){
  const normalized=value=>value.length===16?value+':00':value;
  // Preserve the original exact instant when the user has not changed a local
  // clock field, including repeated daylight-saving hours on the fall-back day.
  const sameStart=normalized(start)===localStamp(visit.started_at);
  const sameEnd=normalized(end)===localStamp(visit.ended_at);
  const started=sameStart?visit.started_at:parseLocalStamp(start);
  const ended=sameEnd?visit.ended_at:parseLocalStamp(end);
  const duration=Number(minutes);
  if(started>ended||minutes.trim()===''||!Number.isFinite(duration)||duration<0||duration>1440)throw Error('Check start, end and elapsed minutes (0–1,440).');
  return {transition:'correct_visit',id:visit.id,revision:visit.revision,
   started_at:started,ended_at:ended,date:sameStart?visit.date:start.slice(0,10),
   duration_seconds:Math.round(duration*60),home_workout:home};
 }
 function openCorrection(visit,start,minutes){
  const normalized=start.length===16?start+':00':start;
  const unchanged=normalized===localStamp(visit.started_at),duration=Number(minutes);
  if(minutes.trim()===''||!Number.isFinite(duration)||duration<0||duration>1440)throw Error('Check elapsed minutes (0–1,440).');
  return {transition:'correct_open',id:visit.id,revision:visit.revision,started_at:unchanged?visit.started_at:parseLocalStamp(start),
   date:unchanged?visit.date:start.slice(0,10),duration_seconds:Math.round(duration*60)};
 }
 function manualVisit(id,start,end,minutes,home){
  const started=parseLocalStamp(start),ended=parseLocalStamp(end),duration=Number(minutes);
  if(started>ended||minutes.trim()===''||!Number.isFinite(duration)||duration<0||duration>1440)throw Error('Check past visit start, end and elapsed minutes (0–1,440).');
  return {transition:'create_finished',id,started_at:started,ended_at:ended,date:start.slice(0,10),duration_seconds:Math.round(duration*60),home_workout:home};
 }
 function candidates(rows,visits,target,date){
  return rows.filter(r=>r.id&&r._revision&&!r.deleted_at&&r.visit_id!==target&&(!date||r.date===date)&&!visits.some(v=>v.id===r.visit_id&&v.status!=='finished'));
 }
 function historyGroups(rows,tracked,grouping,includeEmpty=true,location='all'){
  const groups=new Map(),anchors=new Map(tracked.map(v=>[v.id,v]));
  for(const v of tracked)if(includeEmpty)groups.set('visit:'+v.id,{key:'visit:'+v.id,date:v.date,home:v.home_workout,visit:v,entries:[]});
  for(const row of rows){
   if(row.deleted_at)continue;
   const anchor=anchors.get(row.visit_id);
   const key=anchor?'visit:'+anchor.id:row.date+'|'+(row.visit_id?'visit:'+row.visit_id:grouping==='date'||!row.session_id?'legacy:date':'legacy:'+row.session_id);
   if(!groups.has(key))groups.set(key,{key,date:anchor?.date??row.date,home:anchor?anchor.home_workout:row.home_workout===true,visit:anchor??null,entries:[]});
   const group=groups.get(key);group.entries.push(row);
   if(!anchor&&row.home_workout===true)group.home=true;
  }
  return [...groups.values()].filter(g=>location==='all'||(location==='home')===g.home)
   .sort((a,b)=>b.date.localeCompare(a.date)||(b.visit?.started_at??0)-(a.visit?.started_at??0)||a.key.localeCompare(b.key));
 }
 function idleMinutes(value){
  const n=Number(value);
  if(!Number.isInteger(n)||n<15||n>480)throw Error('Enter an inactivity timeout of 15–480 whole minutes.');
  return n*60;
 }
 function label(v){return v.date+' · '+(v.home_workout?'Home':'Gym')+' · '+localStamp(v.started_at).slice(11,16)+' · '+format(v.elapsed_seconds);}
 function canRestore(v){return ['correct_visit','correct_duration'].includes(v?.history?.at(-1)?.action);}
 return {snapshot,format,localStamp,parseLocalStamp,correction,openCorrection,manualVisit,candidates,historyGroups,idleMinutes,label,canRestore};
})();
if(typeof module==='object'&&module.exports)module.exports=WorkoutVisitClock;
const WorkoutVisitUI=(()=>{
 let current=null,latest=null,finished=[],rows=[],historyEdit=null,serverNow=0,loadedAt=0,busy=false,ready=false,submit=null,reload=null,selectedId=undefined,manualPending=null,regroupSelection=[],regroupTarget=null,openEdit=null;
 const el=id=>document.getElementById(id);
 const now=()=>serverNow+Math.floor(Math.max(0,Date.now()-loadedAt)/1000);
 function option(value,label){const node=document.createElement('option');node.value=value;node.textContent=label;return node;}
 function selectedVisit(){
  const value=el('visitAttach').value;
  return value==='active'?current:finished.find(v=>value==='past:'+v.id)||null;
 }
 function syncAttachment(){
  const visit=selectedVisit();
  el('visitAttachLabel').hidden=!current&&!finished.length;
  el('homeWorkout').disabled=!!visit;
  if(visit){
   el('homeWorkout').checked=visit.home_workout;
   el('manualDate').value=visit.date;
  }
  el('visitAttachHint').textContent=visit?'Exercises will be added to the '+(visit.status==='finished'?'finished ':'current ')+(visit.home_workout?'home':'gym')+' visit on '+visit.date+'.':
   'This save creates a separate visit. Select an existing visit to combine exercises.';
 }
 function fillAttachmentOptions(changedCurrent){
  const select=el('visitAttach'),prior=changedCurrent?(current?'active':'separate'):select.value;
  select.replaceChildren();
  if(current)select.append(option('active','Current visit'));
  select.append(option('separate','Separate visit'));
  for(const v of finished)select.append(option('past:'+v.id,WorkoutVisitClock.label(v)));
  const valid=prior==='separate'||(prior==='active'&&current)||finished.some(v=>prior==='past:'+v.id);
  select.value=valid?prior:current?'active':'separate';
 }
 function fillHistory(){
  const v=finished.find(v=>v.id===el('visitHistorySelect').value)||null;
  historyEdit=v;
  if(!v)return;
  el('visitHistoryStart').value=WorkoutVisitClock.localStamp(v.started_at);
  el('visitHistoryEnd').value=WorkoutVisitClock.localStamp(v.ended_at);
  // Keep second precision when a duration is edited or when another field is saved.
  el('visitDuration').value=String(v.elapsed_seconds/60);
  el('visitHistoryHome').checked=v.home_workout;
  const count=rows.filter(r=>r.visit_id===v.id&&!r.deleted_at).length;
  el('visitHistoryDetail').textContent=v.date+' · '+count+' attached exercise'+(count===1?'':'s')+' · '+(v.history?.length||0)+' recorded lifecycle/correction changes';
  el('visitRestore').hidden=!WorkoutVisitClock.canRestore(v);
 }
 function fillHistoryOptions(){
  const select=el('visitHistorySelect'),prior=select.value;
  select.replaceChildren(...finished.map(v=>option(v.id,WorkoutVisitClock.label(v))));
  const id=finished.some(v=>v.id===prior)?prior:latest?.id;
  if(id)select.value=id;
  if(!historyEdit||historyEdit.id!==id)fillHistory();
  else {
   const latestSelected=finished.find(v=>v.id===id);
   if(latestSelected?.revision!==historyEdit.revision) {
    el('visitHistoryDetail').textContent='This visit changed elsewhere. Reload selected visit before saving a correction.';
   } else {
    const count=rows.filter(r=>r.visit_id===id&&!r.deleted_at).length;
    el('visitHistoryDetail').textContent=latestSelected.date+' · '+count+' attached exercise'+(count===1?'':'s')+' · '+(latestSelected.history?.length||0)+' recorded lifecycle/correction changes';
   }
  }
 }
 function populateRegroup(){
  const target=finished.find(v=>v.id===el('regroupVisit').value)||null;
  regroupTarget=target;regroupSelection=[];
  const box=el('regroupEntries');box.replaceChildren();
  if(!target)return;
  const candidates=WorkoutVisitClock.candidates(rows,[...finished,...(current?[current]:[])],target.id,el('regroupDate').value);
  if(!candidates.length){const p=document.createElement('p');p.textContent='No movable exercises on this date.';box.append(p);}
  for(const row of candidates){
   const label=document.createElement('label');label.className='membership-home';
   const checkbox=document.createElement('input');checkbox.type='checkbox';
   const text=document.createElement('span');text.textContent=row.date+' · '+row.exercise+' · '+(row.visit_id&&finished.some(v=>v.id===row.visit_id)?'Recorded visit':'Standalone or legacy entry');
   label.append(checkbox,text);box.append(label);regroupSelection.push({checkbox,row});
  }
 }
 function regroupOptions(){
  const select=el('regroupVisit'),prior=select.value;
  select.replaceChildren(...finished.map(v=>option(v.id,WorkoutVisitClock.label(v))));
  const id=finished.some(v=>v.id===prior)?prior:latest?.id;
  if(id)select.value=id;
  if(!el('regroupDate').value&&id)el('regroupDate').value=finished.find(v=>v.id===id).date;
  // Retain any checked selections on background refresh. Their captured
  // revisions are checked at the server rather than silently refreshed.
  if(!regroupTarget||regroupTarget.id!==id||!el('visitRegroup').open)populateRegroup();
 }
 async function createManual(){
  if(busy||!ready)return;
  try {
   if(!manualPending){
    const id=Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('');
    manualPending=WorkoutVisitClock.manualVisit(id,el('manualVisitStart').value,el('manualVisitEnd').value,el('manualVisitDuration').value,el('manualVisitHome').checked);
   }
   busy=true;render();el('visitFeedback').textContent='Saving past visit…';
   await submit(manualPending);manualPending=null;
   for(const id of ['manualVisitStart','manualVisitEnd','manualVisitDuration'])el(id).value='';
   el('manualVisitHome').checked=false;
   await reload();el('visitFeedback').textContent='Finished visit saved.';
  }catch(e){el('visitFeedback').textContent=e.message+(manualPending?' Retry unchanged visit or discard and review history.':'');}
  finally{busy=false;render();}
 }
 async function moveSelected(){
  if(busy||!regroupTarget)return;
  const selection=regroupSelection.filter(x=>x.checkbox.checked);
  if(!selection.length||selection.length>100){el('visitFeedback').textContent='Choose 1–100 exercises to move.';return;}
  if(!window.confirm('Move '+selection.length+' exercises into the selected finished visit? Original measurements remain; check membership counts afterward.'))return;
  busy=true;render();el('visitFeedback').textContent='Moving selected exercises…';
  try{
   await submit({transition:'reassign_entries',id:regroupTarget.id,revision:regroupTarget.revision,entries:selection.map(x=>({id:x.row.id,revision:x.row._revision}))});
   regroupTarget=null;await reload();populateRegroup();el('visitFeedback').textContent='Selected exercises moved.';
  }catch(e){el('visitFeedback').textContent=e.message+' Refresh the target and review selections before retrying.';}
  finally{busy=false;render();}
 }
 function render(){
  if(!ready)return;
  const view=WorkoutVisitClock.snapshot(current,now());
  el('visitState').textContent=current?(view.stale?'Check timer':current.status==='paused'?'Paused':'In progress'):'Ready';
  const summary=current?(view.stale?'Timer stopped at the last recorded activity. Resume, or finish and correct the elapsed time.':
   (current.home_workout?'Home workout':'Gym visit')+' · '+current.date+' · '+(current.status==='paused'?'Paused; you can still log exercises.':'Add exercises below as you go.')):
   latest?'Last visit: '+latest.date+' · '+WorkoutVisitClock.format(latest.elapsed_seconds):'Start a visit when you arrive; finish when you leave.';
  if(el('visitSummary').textContent!==summary)el('visitSummary').textContent=summary;
  el('visitClock').textContent=WorkoutVisitClock.format(current?view.elapsed:0);
  el('visitStart').hidden=!!current;
  el('visitHomeLabel').hidden=!!current;
  el('visitPause').hidden=!current||current.status!=='active'||view.stale;
  el('visitResume').hidden=!current||(current.status!=='paused'&&!view.stale);
  el('visitFinish').hidden=!current;
  el('visitOpenCorrection').hidden=current?.status!=='paused';
  el('visitCorrection').hidden=!latest;el('visitRegroup').hidden=!latest;
  el('manualVisitSave').textContent=manualPending?'Retry same visit':'Add finished visit';
  el('manualVisitDiscard').hidden=!manualPending||busy;
  for(const id of ['manualVisitStart','manualVisitEnd','manualVisitDuration','manualVisitHome'])el(id).disabled=busy||!!manualPending;
  el('visitIdle').disabled=busy||!!(current&&current.status==='active'&&!view.stale);
  el('visitIdleHint').textContent=current&&current.status==='active'&&!view.stale?'This visit uses '+(current.idle_seconds??7200)/60+' minutes of inactivity. Pause or resume a forgotten visit to change it.':'Applies when starting or resuming a visit. The timer stops at the last recorded activity.';
  for(const id of ['visitStart','visitPause','visitResume','visitFinish','visitCorrect','visitRestore','visitReloadHistory','visitHistorySelect','visitHistoryStart','visitHistoryEnd','visitDuration','visitHistoryHome','manualVisitSave','regroupSave','regroupVisit','regroupDate','visitRefresh','visitOpenSave','visitOpenStart','visitOpenDuration'])el(id).disabled=busy;
 }
 function load(data){
  ready=!data.visits_error&&Array.isArray(data.visits);
  el('visitControls').hidden=!ready;
  if(!ready){
   current=null;latest=null;finished=[];historyEdit=null;el('visitState').textContent='Unavailable';
   el('visitSummary').textContent=data.visits_error||'Visit data is unavailable.';
   el('visitAttachLabel').hidden=true;el('homeWorkout').disabled=false;if(typeof WorkoutRestUI!=='undefined')WorkoutRestUI.setVisit(null);return;
  }
  const visits=data.visits;
  rows=data.entries||[];
  current=visits.find(v=>v.status!=='finished')||null;
  if(current?.status==='paused'&&(!openEdit||openEdit.id!==current.id||!el('visitOpenCorrection').open)){
   openEdit=current;el('visitOpenStart').value=WorkoutVisitClock.localStamp(current.started_at);el('visitOpenDuration').value=String(current.elapsed_seconds/60);
  } else if(current?.status!=='paused')openEdit=null;
  finished=visits.filter(v=>v.status==='finished').sort((a,b)=>b.started_at-a.started_at);
  latest=finished[0]||null;
  serverNow=current?.server_now||latest?.server_now||Math.floor(Date.now()/1000);loadedAt=Date.now();
  const currentId=current?.id??null,changedCurrent=selectedId!==currentId;
  if(changedCurrent||busy||!el('visitIdle').dataset.initialized){
   const recent=current||[...visits].reverse().find(v=>Number.isInteger(v.idle_seconds));
   el('visitIdle').value=String((recent?.idle_seconds??7200)/60);el('visitIdle').dataset.initialized='yes';
  }
  selectedId=currentId;
  fillAttachmentOptions(changedCurrent);
  if(changedCurrent&&el('visitAttach').value==='separate'){el('homeWorkout').checked=false;el('manualDate').value=localDate();}
  fillHistoryOptions();regroupOptions();
  syncAttachment();render();if(typeof WorkoutRestUI!=='undefined')WorkoutRestUI.setVisit(current?.id??null);
 }
 function attach(rows,body){
  const visit=selectedVisit();
  if(!visit){
   if(current)body.set('visit_scope','separate');
   return;
  }
  if(WorkoutVisitClock.snapshot(visit,now()).stale)throw Error('Resume or finish the forgotten visit before saving an exercise.');
  if(rows.some(r=>r.date!==visit.date))throw Error('Choose the selected visit date ('+visit.date+') or select Separate visit.');
  body.set('visit_id',visit.id);body.set('home_workout',visit.home_workout?'1':'0');
  if(visit.status==='finished'){body.set('visit_scope','finished');body.set('visit_revision',String(visit.revision));}
 }
 async function transition(action){
  if(!ready||busy)return;
  busy=true;render();el('visitFeedback').textContent='Saving…';
  const historyAction=['correct_visit','restore_visit'].includes(action);
  try{
   let input={transition:action};
   if(action==='start'){input.date=localDate();input.home_workout=el('visitHome').checked;input.idle_seconds=WorkoutVisitClock.idleMinutes(el('visitIdle').value);}
   else if(historyAction){
    if(!historyEdit)throw Error('No finished visit selected.');
    if(action==='correct_visit')input=WorkoutVisitClock.correction(historyEdit,el('visitHistoryStart').value,el('visitHistoryEnd').value,el('visitDuration').value,el('visitHistoryHome').checked);
    else {input.id=historyEdit.id;input.revision=historyEdit.revision;}
   }else if(action==='correct_open'){
    if(!openEdit)throw Error('Pause the visit first.');
    input=WorkoutVisitClock.openCorrection(openEdit,el('visitOpenStart').value,el('visitOpenDuration').value);
   }else {
    if(!current)throw Error('No open visit selected.');
    input.id=current.id;input.revision=current.revision;
    if(action==='resume')input.idle_seconds=WorkoutVisitClock.idleMinutes(el('visitIdle').value);
   }
   await submit(input);
   if(historyAction)historyEdit=null;
   if(action==='correct_open')openEdit=null;
   await reload();el('visitFeedback').textContent='Visit saved.';
  }catch(e){
   el('visitFeedback').textContent=e.message+' Your existing records were retained; review the current visit before retrying.';
   // Refresh on competing device or uncertain network response. Keep draft
   // correction fields rather than overwriting edits without notice.
   await reload();
  }finally{busy=false;render();}
 }
 function init(send,refresh){
  submit=send;reload=refresh;if(typeof WorkoutRestUI!=='undefined')WorkoutRestUI.init();
  for(const [id,action] of [['visitStart','start'],['visitPause','pause'],['visitResume','resume'],['visitFinish','finish'],['visitCorrect','correct_visit'],['visitRestore','restore_visit'],['visitOpenSave','correct_open']])
   el(id).addEventListener('click',()=>transition(action));
  el('visitHistorySelect').addEventListener('change',fillHistory);
  el('visitOpenCorrection').addEventListener('toggle',()=>{if(el('visitOpenCorrection').open&&current?.status==='paused'){openEdit=current;el('visitOpenStart').value=WorkoutVisitClock.localStamp(current.started_at);el('visitOpenDuration').value=String(current.elapsed_seconds/60);}});
  el('manualVisitSave').addEventListener('click',createManual);
  el('manualVisitDiscard').addEventListener('click',async()=>{
   if(busy||!manualPending||!window.confirm('Discard this retry and review history? The first request may already have created the visit.'))return;
   manualPending=null;await reload();render();
  });
  el('regroupVisit').addEventListener('change',()=>{const target=finished.find(v=>v.id===el('regroupVisit').value);if(target)el('regroupDate').value=target.date;populateRegroup();});
  el('regroupDate').addEventListener('change',populateRegroup);
  el('regroupSave').addEventListener('click',moveSelected);
  el('visitRegroup').addEventListener('toggle',()=>{if(el('visitRegroup').open)populateRegroup();});
  el('visitRefresh').addEventListener('click',async()=>{if(busy)return;busy=true;render();try{const ok=await reload();if(ok!==false){populateRegroup();el('visitFeedback').textContent='Visit data refreshed.';}}finally{busy=false;render();}});

  el('visitReloadHistory').addEventListener('click',async()=>{
   if(busy)return;
   busy=true;render();try{await reload();fillHistory();el('visitFeedback').textContent='Selected visit refreshed; review its current values.';}finally{busy=false;render();}
  });
  el('visitAttach').addEventListener('change',()=>{
   if(el('visitAttach').value==='separate'){el('homeWorkout').checked=false;el('manualDate').value=localDate();}
   syncAttachment();
  });
  setInterval(render,1000);
 }
 return {load,init,attach,refresh:render,syncDate:syncAttachment};
})();
