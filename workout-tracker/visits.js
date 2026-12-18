/* File Name: visits.js
Author: Jason Lamb (with help from ChatGPT)
Description: Server-backed visit controls and timestamp-based timer.
Revision: 1.1.0 | Created/modified 2026-12-17 */
'use strict';
const WorkoutVisitClock=(()=>{
 function snapshot(v,now){
  if(!v)return {elapsed:0,stale:false};
  const stale=v.status==='active'&&now-v.activity_at>=7200;
  return {elapsed:v.status==='active'?v.elapsed_seconds+Math.max(0,(stale?v.activity_at:now)-v.running_since):v.elapsed_seconds,stale};
 }
 function format(seconds){const n=Math.max(0,Math.floor(seconds));return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(x=>String(x).padStart(2,'0')).join(':');}
 return {snapshot,format};
})();
if(typeof module==='object'&&module.exports)module.exports=WorkoutVisitClock;
const WorkoutVisitUI=(()=>{
 let current=null,latest=null,serverNow=0,loadedAt=0,busy=false,ready=false,submit=null,reload=null,selectedId=null;
 const el=id=>document.getElementById(id);
 const now=()=>serverNow+Math.floor(Math.max(0,Date.now()-loadedAt)/1000);
 function syncAttachment(){
  const attaching=current&&el('visitAttach').value==='active';
  el('visitAttachLabel').hidden=!current;
  el('homeWorkout').disabled=!!attaching;
  if(attaching){
   el('homeWorkout').checked=current.home_workout;
   el('manualDate').value=current.date;
  }
  el('visitAttachHint').textContent=attaching?'Exercises will be added to this '+(current.home_workout?'home':'gym')+' visit on '+current.date+'.':
   'This save creates a separate visit. Use the current-visit option to combine exercises.';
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
  el('visitCorrection').hidden=!!current||!latest;
  for(const id of ['visitStart','visitPause','visitResume','visitFinish','visitCorrect'])el(id).disabled=busy;
 }
 function load(data){
  ready=!data.visits_error&&Array.isArray(data.visits);
  el('visitControls').hidden=!ready;
  if(!ready){
   current=null;latest=null;el('visitState').textContent='Unavailable';
   el('visitSummary').textContent=data.visits_error||'Visit data is unavailable.';
   el('visitAttachLabel').hidden=true;el('homeWorkout').disabled=false;if(typeof WorkoutRestUI!=='undefined')WorkoutRestUI.setVisit(null);return;
  }
  const visits=data.visits;
  current=visits.find(v=>v.status!=='finished')||null;
  latest=visits.filter(v=>v.status==='finished').sort((a,b)=>b.started_at-a.started_at)[0]||null;
  serverNow=current?.server_now||latest?.server_now||Math.floor(Date.now()/1000);loadedAt=Date.now();
  if(selectedId!==current?.id){
   el('visitAttach').value='active';selectedId=current?.id;
   if(!current){el('homeWorkout').checked=false;el('manualDate').value=localDate();}
  }
  if(latest)el('visitDuration').value=String(Math.round(latest.elapsed_seconds/60*100)/100);
  syncAttachment();render();if(typeof WorkoutRestUI!=='undefined')WorkoutRestUI.setVisit(current?.id??null);
 }
 function attach(rows,body){
  if(!current||el('visitAttach').value!=='active'){
   if(current&&el('visitAttach').value==='separate')body.set('visit_scope','separate');
   return;
  }
  if(WorkoutVisitClock.snapshot(current,now()).stale)throw Error('Resume or finish the forgotten visit before saving an exercise.');
  if(rows.some(r=>r.date!==current.date))throw Error('Choose the current visit date ('+current.date+') or select Separate visit.');
  body.set('visit_id',current.id);body.set('home_workout',current.home_workout?'1':'0');
 }
 async function transition(action){
  if(!ready||busy)return;
  busy=true;render();el('visitFeedback').textContent='Saving…';
  try{
   const input={transition:action};
   if(action==='start'){input.date=localDate();input.home_workout=el('visitHome').checked;}
   else {
    const visit=action==='correct_duration'?latest:current;
    if(!visit)throw Error('No visit selected.');
    input.id=visit.id;input.revision=visit.revision;
    if(action==='correct_duration'){
     const raw=el('visitDuration').value;
     if(raw.trim()===''||!Number.isFinite(Number(raw))||Number(raw)<0||Number(raw)>1440)throw Error('Enter a duration between 0 and 1,440 minutes.');
     input.duration_seconds=Math.round(Number(raw)*60);
    }
   }
   await submit(input);await reload();el('visitFeedback').textContent='Visit saved.';
  }catch(e){
   el('visitFeedback').textContent=e.message+' Your existing records were retained.';
   // Re-read after a competing device or ambiguous connection failure.
   await reload();
  }finally{busy=false;render();}
 }
 function init(send,refresh){
  submit=send;reload=refresh;if(typeof WorkoutRestUI!=='undefined')WorkoutRestUI.init();
  for(const [id,action] of [['visitStart','start'],['visitPause','pause'],['visitResume','resume'],['visitFinish','finish'],['visitCorrect','correct_duration']])
   el(id).addEventListener('click',()=>transition(action));
  el('visitAttach').addEventListener('change',()=>{
   if(el('visitAttach').value==='separate'){el('homeWorkout').checked=false;el('manualDate').value=localDate();}
   syncAttachment();
  });
  setInterval(render,1000);
 }
 return {load,init,attach,refresh:render,syncDate:syncAttachment};
})();
