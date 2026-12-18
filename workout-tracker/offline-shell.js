/* File Name: offline-shell.js
Author: Jason Lamb (with help from ChatGPT)
Description: Offline-only strength set entry using minimal opted-in account context and the existing exact FIFO.
Revision: 1.0.0 | Created/modified 2026-12-18 */
'use strict';
(()=>{
 const el=id=>document.getElementById(id),C=WorkoutOfflineContext;
 let state=null,busy=false,dirty=false;
 const status=text=>{el('offlineStatus').textContent=text;};
 const load=async()=>{
  state=C.read();const open=!!state?.visit;
  el('offlineEntry').hidden=!open;el('offlineDisable').hidden=!state;
  if(!state){status('Offline access is disabled or has expired. Reconnect and sign in to continue.');return;}
  if(!open){status('No open visit was saved on this device. Reconnect to start a visit.');return;}
  status('Offline visit available. Record new sets locally.');
  el('offlineVisit').textContent='Saved visit date: '+state.visit.date;
  WorkoutUnits.setMode(state.units);
  WorkoutUnits.bind(el('offlineWeight'),'weight_lb',el('offlineWeightLabel'),null,null,10000);
  const scope=state.scope;
  try{const rows=await WorkoutOutbox.list(scope);if(state?.scope===scope&&C.read()?.scope===scope)el('offlinePending').textContent=rows.length+' pending set operation(s).';}
  catch(_){status('Browser storage unavailable. Reconnect to log workouts.');el('offlineSave').disabled=true;}
 };
 const reconnect=()=>{if(!busy)location.href=new URL('./',location.href).href;};
 el('offlineSet').addEventListener('input',()=>{dirty=true;});
 el('offlineSet').addEventListener('submit',async event=>{
  event.preventDefault();if(busy)return;
  const active=C.read();if(!state?.visit||active?.scope!==state.scope||active.visit?.id!==state.visit.id){status('Offline authorization changed. Reconnect before logging.');await load();return;}
  const exercise=el('offlineExercise').value.trim().toLowerCase(),reps=Number(el('offlineReps').value),note=el('offlineNote').value.trim();
  if(!/^[a-z0-9][a-z0-9 _-]{1,79}$/.test(exercise)||!Number.isInteger(reps)||reps<1||reps>1000||note.length>120){status('Check exercise, reps and note.');return;}
  let weight;try{weight=WorkoutUnits.read(el('offlineWeight'));}catch(e){status(e.message);return;}
  const date=new Date(),time=[date.getHours(),date.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':');
  const zone=-date.getTimezoneOffset(),offset=(zone<0?'-':'+')+String(Math.floor(Math.abs(zone)/60)).padStart(2,'0')+':'+String(Math.abs(zone)%60).padStart(2,'0');
  const operation_id=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
  const set={reps,weight_lb:weight.value,note,...(weight.source?{source_weight:weight.source}:{})};
  const record={kind:'log_live_set',request:{visit_id:active.visit.id,operation_id,exercise,time_local:time,utc_offset:offset,set},autoRest:false};
  busy=true;el('offlineSave').disabled=true;
  try{
   const rows=await WorkoutOutbox.enqueue(active.scope,record);
   if(C.read()?.scope!==active.scope){await load();return;}
   el('offlinePending').textContent=rows.length+' pending set operation(s).';
   el('offlineNote').value='';dirty=false;
   status('Set saved locally. It will sync after the same account reconnects.');
  }catch(e){status(e.message+' No additional set was confirmed.');}
  finally{busy=false;el('offlineSave').disabled=false;}
 });
 el('offlineDisable').addEventListener('click',()=>{C.revoke();dirty=false;el('offlineSet').reset();load();status('Offline access disabled. Pending sets remain private to the original account.');});
 el('offlineReturn').addEventListener('click',()=>{if(!dirty||confirm('Return to the online app? Any unqueued form entry will be lost.'))reconnect();});
 addEventListener('online',()=>{if(!dirty)reconnect();else status('Connection restored. Save the draft locally or return to sync.');});
 addEventListener('storage',event=>{if(event.key===C.key&&(C.read()?.scope!==state?.scope||C.read()?.visit?.id!==state?.visit?.id||C.read()?.units!==state?.units)){el('offlineSet').reset();dirty=false;load();}});
 load();
})();
