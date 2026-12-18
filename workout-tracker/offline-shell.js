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
  WorkoutUnits.bind(el('offlineDistance'),'distance_miles',el('offlineDistanceLabel'),null,null,100000);
  WorkoutUnits.bind(el('offlineSpeed'),'speed_mph',el('offlineSpeedLabel'),null,null,100000);
  updateType();
  const scope=state.scope;
  try{const rows=await WorkoutOutbox.list(scope);if(state?.scope===scope&&C.read()?.scope===scope)el('offlinePending').textContent=rows.length+' pending workout operation(s).';}
  catch(_){status('Browser storage unavailable. Reconnect to log workouts.');el('offlineSave').disabled=true;}
 };
 function updateType(){
  const strength=el('offlineType').value==='strength';
  el('offlineStrength').hidden=!strength;el('offlineTimed').hidden=strength;
  for(const input of el('offlineStrength').querySelectorAll('input'))input.disabled=!strength;
  for(const input of el('offlineTimed').querySelectorAll('input'))input.disabled=strength;
  el('offlineNote').maxLength=strength?120:2000;
 }
 el('offlineType').addEventListener('change',updateType);
 const reconnect=()=>{if(busy)return;const target=new URL('./',location.href).href;if(location.href===target||location.href===new URL('index.php',target).href)location.reload();else location.href=target;};
 el('offlineSet').addEventListener('input',()=>{dirty=true;});
 el('offlineSet').addEventListener('submit',async event=>{
  event.preventDefault();if(busy)return;
  const active=C.read();if(!state?.visit||active?.scope!==state.scope||active.visit?.id!==state.visit.id){status('Offline authorization changed. Reconnect before logging.');await load();return;}
  const exercise=el('offlineExercise').value.trim().toLowerCase(),reps=Number(el('offlineReps').value),note=el('offlineNote').value.trim(),timed=el('offlineType').value==='timed';
  if(!/^[a-z0-9][a-z0-9 _-]{1,79}$/.test(exercise)||(!timed&&(!Number.isInteger(reps)||reps<1||reps>1000||note.length>120))||note.length>2000){status('Check exercise, repetitions and note.');return;}
  const date=new Date(),time=[date.getHours(),date.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':');
  const zone=-date.getTimezoneOffset(),offset=(zone<0?'-':'+')+String(Math.floor(Math.abs(zone)/60)).padStart(2,'0')+':'+String(Math.abs(zone)%60).padStart(2,'0');
  const operation_id=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
  const shared={visit_id:active.visit.id,operation_id,exercise,time_local:time,utc_offset:offset};
  let record;
  try{
   if(timed){
    const field=id=>el(id).value===''?null:Number(el(id).value);
    const minutes=field('offlineMinutes')??0,seconds=field('offlineSeconds')??0;
    if(!Number.isInteger(minutes)||!Number.isInteger(seconds)||minutes<0||seconds<0||seconds>59||minutes*60+seconds<1||minutes*60+seconds>86400)throw Error('Enter a duration between 1 second and 24 hours.');
    const distance=WorkoutUnits.read(el('offlineDistance')),speed=WorkoutUnits.read(el('offlineSpeed')),source_units={};
    if(distance.source)source_units.distance_miles=distance.source;if(speed.source)source_units.speed_mph=speed.source;
    const entry={date:active.visit.date,duration_minutes:minutes,duration_seconds:seconds,distance_miles:distance.value,speed_mph:speed.value,
     incline_percent:field('offlineIncline'),calories_kcal:field('offlineCalories'),heart_rate_bpm:field('offlineHeart'),notes:note,source_units};
    record={kind:'log_offline_exercise',request:{...shared,entry},autoRest:false,visitDate:active.visit.date};
   }else{
    const weight=WorkoutUnits.read(el('offlineWeight'));
    const set={reps,weight_lb:weight.value,note,...(weight.source?{source_weight:weight.source}:{})};
    record={kind:'log_live_set',request:{...shared,set},autoRest:false,visitDate:active.visit.date};
   }
  }catch(e){status(e.message);return;}
  busy=true;el('offlineSave').disabled=true;
  try{
   const rows=await WorkoutOutbox.enqueue(active.scope,record);
   if(C.read()?.scope!==active.scope){await load();return;}
   el('offlinePending').textContent=rows.length+' pending workout operation(s).';
   el('offlineNote').value='';dirty=false;
   status((timed?'Workout':'Set')+' saved locally. It will sync after the same account reconnects.');
  }catch(e){status(e.message+' No additional set was confirmed.');}
  finally{busy=false;el('offlineSave').disabled=false;}
 });
 el('offlineDisable').addEventListener('click',()=>{C.revoke();dirty=false;el('offlineSet').reset();load();status('Offline access disabled. Pending sets remain private to the original account.');});
 el('offlineReturn').addEventListener('click',()=>{if(!dirty||confirm('Return to the online app? Any unqueued form entry will be lost.'))reconnect();});
 addEventListener('online',()=>{if(!dirty)reconnect();else status('Connection restored. Save the draft locally or return to sync.');});
 addEventListener('storage',event=>{if(event.key===C.key&&(C.read()?.scope!==state?.scope||C.read()?.visit?.id!==state?.visit?.id||C.read()?.units!==state?.units)){el('offlineSet').reset();dirty=false;load();}});
 load();
})();
