/* File Name: rest-timer.js
Author: Jason Lamb (with help from ChatGPT)
Description: Silent, timestamp-driven rest countdown with pause, extend and reset.
Revision: 1.2.0 | Created 2026-12-17 | Modified 2026-12-18 */
'use strict';
const WorkoutRestTimer=(()=>{
 function fresh(seconds=90){return {remaining:seconds,deadline:null,status:'ready'};}
 function remaining(state,now){return state.status==='running'?Math.max(0,Math.ceil((state.deadline-now)/1000)):state.remaining;}
 function transition(state,action,now,seconds=90){
  const left=remaining(state,now);
  switch(action){
   case 'start': {
    const duration=state.status==='paused'&&left>0?left:seconds;
    return {remaining:duration,deadline:now+duration*1000,status:'running'};
   }
   case 'pause':return state.status==='running'&&left>0?{remaining:left,deadline:null,status:'paused'}:state;
   case 'extend':return state.status==='running'&&left>0?
    {remaining:Math.min(600,left+15),deadline:now+Math.min(600,left+15)*1000,status:'running'}:
    {remaining:Math.min(600,left+15),deadline:null,status:'paused'};
   case 'reset':return fresh(seconds);
   case 'skip':return {remaining:0,deadline:null,status:'done'};
   case 'tick':return state.status==='running'&&left===0?{remaining:0,deadline:null,status:'done'}:state;
   default:return state;
  }
 }
 function valid(state){return !!state&&['ready','running','paused','done'].includes(state.status)&&Number.isInteger(state.remaining)&&state.remaining>=0&&state.remaining<=600&&(state.status==='running'?Number.isFinite(state.deadline):state.deadline===null);}
 return {fresh,remaining,transition,valid};
})();
if(typeof module==='object'&&module.exports)module.exports=WorkoutRestTimer;

const WorkoutRestUI=(()=>{
 let state=WorkoutRestTimer.fresh(),visitId=null,seconds=90;
 const el=id=>document.getElementById(id);
 const storageKey='workout-tracker-rest-v1';
 function persist(){
  try{if(visitId)sessionStorage.setItem(storageKey,JSON.stringify({visitId,seconds,state}));else sessionStorage.removeItem(storageKey);}catch(_){}
 }
 function render(){
  if(!visitId)return;
  const now=Date.now(),next=WorkoutRestTimer.transition(state,'tick',now,seconds);
  if(next!==state){state=next;persist();}
  const left=WorkoutRestTimer.remaining(state,now);
  el('restClock').textContent=String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0');
  const running=state.status==='running';
  el('restStart').textContent=state.status==='paused'?'Resume rest':'Start rest';
  el('restStart').hidden=running;
  el('restPause').hidden=!running;
  el('restSeconds').disabled=running||state.status==='paused';
  const status=state.status==='done'?'Rest complete':state.status==='paused'?'Paused':'';
  if(el('restStatus').textContent!==status)el('restStatus').textContent=status;
 }
 function setVisit(id){
  if(visitId===id)return;
  visitId=id;
  state=WorkoutRestTimer.fresh();seconds=90;
  if(id){
   try{
    const saved=JSON.parse(sessionStorage.getItem(storageKey)||'null');
    if(saved?.visitId===id&&WorkoutRestTimer.valid(saved.state)&&Number.isInteger(saved.seconds)&&saved.seconds>=15&&saved.seconds<=600){
     state=saved.state;seconds=saved.seconds;
    }
   }catch(_){}
  }
  el('restPanel').hidden=!id;el('restSeconds').value=String(seconds);
  persist();render();
 }
 function change(action){
  if(!visitId)return;
  state=WorkoutRestTimer.transition(state,action,Date.now(),seconds);persist();render();
 }
 function init(){
  for(const [id,action] of [['restStart','start'],['restPause','pause'],['restExtend','extend'],['restReset','reset'],['restSkip','skip']])
   el(id).addEventListener('click',()=>change(action));
  el('restSeconds').addEventListener('change',()=>{
   const value=Number(el('restSeconds').value);
   if(!Number.isInteger(value)||value<15||value>600){el('restSeconds').value=String(seconds);return;}
   seconds=value;change('reset');
  });
  setInterval(render,250);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)render();});
 }
 function startAfterSet(id,preset){if(id!==visitId)return;if(Number.isInteger(preset)&&preset>=15&&preset<=600){seconds=preset;el('restSeconds').value=String(seconds);}change('reset');change('start');}
 return {init,setVisit,startAfterSet};
})();
