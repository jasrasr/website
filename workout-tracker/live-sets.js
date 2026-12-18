/* File Name: live-sets.js
Author: Jason Lamb (with help from ChatGPT)
Description: Immediate strength logging and exact-payload retries.
Revision: 1.0.0 | Created/modified 2026-12-18 */
'use strict';
const WorkoutLiveSets=(()=>{
 function request(visitId,operationId,exercise,reps,weight,note,time,offset){
  const name=exercise.trim().toLowerCase();
  if(!/^[a-z0-9][a-z0-9 _-]{1,79}$/.test(name))throw Error('Enter an exercise name of 2–80 characters.');
  const count=Number(reps),load=weight.trim()===''?null:Number(weight);
  if(!Number.isInteger(count)||count<1||count>1000)throw Error('Enter 1–1000 repetitions.');
  if(load!==null&&(!Number.isFinite(load)||load<0||load>10000))throw Error('Enter a valid weight or leave it blank.');
  if(note.length>120)throw Error('Set note must be 120 characters or fewer.');
  return {visit_id:visitId,operation_id:operationId,exercise:name,time_local:time,utc_offset:offset,
   set:{reps:count,weight_lb:load,note:note.trim()}};
 }
 function summaries(entries,visitId){
  return entries.filter(e=>e.visit_id===visitId&&e.live_strength===true)
   .map(e=>({exercise:e.exercise,sets:Array.isArray(e.sets_detail)?e.sets_detail.length:0}));
 }
 return {request,summaries};
})();
if(typeof module==='object'&&module.exports)module.exports=WorkoutLiveSets;
const WorkoutLiveSetsUI=(()=>{
 let current=null,pending=null,busy=false,send=null,refresh=null,rows=[],autoRest=false;
 const el=id=>document.getElementById(id);
 const fieldIds=['liveSetExercise','liveSetReps','liveSetWeight','liveSetNote','liveSetAutoRest'];
 function render(){
  el('liveSetsPanel').hidden=!current&&!pending;
  for(const id of fieldIds)el(id).disabled=busy||!!pending;
  el('liveSetSave').disabled=busy||(!current&&!pending);
  el('liveSetSave').textContent=busy?'Saving set…':pending?'Retry same set':'Log set';
  el('liveSetDiscard').hidden=!pending||busy;
  const list=el('liveSetSummary');list.replaceChildren();
  for(const summary of WorkoutLiveSets.summaries(rows,current?.id)){
   const li=document.createElement('li');li.textContent=summary.exercise+' · '+summary.sets+' saved set'+(summary.sets===1?'':'s');list.append(li);
  }
 }
 function load(data){
  current=Array.isArray(data.visits)?data.visits.find(v=>v.status!=='finished')||null:null;
  rows=data.entries||[];render();
 }
 async function submit(){
  if(busy||(!current&&!pending))return;
  if(!pending){
   if(current.stale){el('liveSetStatus').textContent='Resume the forgotten visit first.';return;}
   try{
    const operation=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
    pending=WorkoutLiveSets.request(current.id,operation,el('liveSetExercise').value,el('liveSetReps').value,
     el('liveSetWeight').value,el('liveSetNote').value,localTime(),offset());
    autoRest=el('liveSetAutoRest').checked;
   }catch(e){el('liveSetStatus').textContent=e.message;return;}
  }
  const request=pending;
  busy=true;render();el('liveSetStatus').textContent='Saving set…';
  try{
   const result=await send(request);
   pending=null;
   const index=rows.findIndex(e=>e.id===result.entry.id);
   if(index<0)rows=[...rows,result.entry];else rows=rows.map((e,i)=>i===index?result.entry:e);
   el('liveSetNote').value='';
   el('liveSetStatus').textContent=result.duplicate?'Set already saved — no duplicate added.':'Set saved.';
   if(autoRest&&current?.id===request.visit_id&&typeof WorkoutRestUI!=='undefined')WorkoutRestUI.startAfterSet(request.visit_id);
   await refresh();
  }catch(e){
   el('liveSetStatus').textContent=e.message+' Retry the same set to avoid a duplicate.';
  }finally{busy=false;render();}
 }
 function init(post,reload){
  send=post;refresh=reload;
  el('liveSetForm').addEventListener('submit',event=>{event.preventDefault();submit();});
  el('liveSetDiscard').addEventListener('click',async()=>{
   if(!pending||busy)return;
   if(!window.confirm('Discard this retry? If the first request reached the server, the set is already saved. Check the refreshed history before logging it again.'))return;
   pending=null;el('liveSetStatus').textContent='Retry discarded. Check saved workout history before logging again.';
   await refresh();render();
  });
 }
 return {init,load};
})();
