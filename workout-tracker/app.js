/* File Name: app.js
Author: Jason Lamb (with help from ChatGPT)
Description: Workout quick entry, editable review, and per-exercise trends.
Revision: 2.8.0
Created Date: 2026-10-21
Modified Date: 2026-12-31
Changelog: 2.6.0 - Explicit authorized AI settings, parser consent and cross-account transient draft clearing. 2.4.0 - Load private dashboard and measurement settings. 2.3.0 - Integrate private planner and local coach. 2.2.4 - Visit-grouped history and foreground refresh; account-scoped set replay. 2.2.2 - Initialize immediate live set logging. 2.2.0 - Server-backed visit timer and attachment. 2.1.0 - Private membership cost and visit foundation. 2.0.0 - Render independent all-exercises time chart with each workout and cumulative duration. 1.9.0 - Use real mobile canvas sizing, readable X-axis workout dates and inset data markers. 1.8.0 - Keep MM:SS precise and overlay cumulative totals on each-workout charts. 1.7.0 - Multi-photo galleries and upload-after-save controls while keeping earlier uploads. 1.6.0 - Read-only workout attendance, weekday percentages and calendar/weekday streaks. 1.5.1 - Display and edit heart rate BPM with cardio-focused fields and separate trends. 1.5.0 - Add authenticated workout details/photo viewer and private backup download UI. 1.4.0 - Editable set-by-set weight/reps, custom measurements, calories and exercise-specific progress. 1.3.2 - Optimize mobile exercise fields, retain hidden measurements, and keep optional metrics near the measurements. 1.3.1 - Fix Edit button crash caused by adding an empty CSS class during form creation. 1.3.0 - Add safe entry editing, tags, incline and history filtering. 1.2.0 - Add opt-in AI retry and private config status. 1.1.0 - Local parsing without API key and multi-exercise saving. */
'use strict';
const $=selector=>document.querySelector(selector);
const measures=[['distance_miles','Miles'],['duration_minutes','Minutes'],['duration_seconds','Seconds (0–59)'],['speed_mph','Speed (mph)'],['incline_percent','Treadmill incline (%)'],['calories_kcal','Calories (kcal)'],['heart_rate_bpm','Heart rate (BPM)'],['reps','Reps'],['sets','Sets'],['weight_lb','Weight (lb)']];
let entries=[];
let editingId=null;
let editingRevision=null;
let showAllHistory=false;
let manualAdvanced=null;
let detailEntryId=null;
let historyVisits=[],historyGrouping='session',currentAccountScope=null,deletedEntries=[],visibilityBusy=false;
function localDate(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
function localTime(d=new Date()){return [String(d.getHours()).padStart(2,'0'),String(d.getMinutes()).padStart(2,'0')].join(':');}
function offset(d=new Date()){const n=-d.getTimezoneOffset(),a=Math.abs(n);return (n>=0?'+':'-')+String(Math.floor(a/60)).padStart(2,'0')+':'+String(a%60).padStart(2,'0');}
function niceDay(day){return new Date(day+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});}
function titleCase(name){return name.replace(/\b\w/g,c=>c.toUpperCase());}
function message(text,error=false){$('#message').textContent=text;$('#message').classList.toggle('error',error);}
async function api(body){
 const response=await fetch('?api=1'+(body?'':'&today='+encodeURIComponent(localDate())),body?{method:'POST',body,credentials:'same-origin'}:{credentials:'same-origin'});
 let data;try{data=await response.json();}catch(_){if((response.status===401||response.status===403)&&typeof WorkoutOffline!=='undefined')WorkoutOffline.revoke();throw Error('Unable to reach workout service.');}
 if((response.status===401||(response.status===403&&!data.ai_denied))&&typeof WorkoutOffline!=='undefined')WorkoutOffline.revoke();
 if(!response.ok)throw Error(data.error||data.message||'Workout request failed.');return data;
}
function payload(action){const data=new FormData();data.set('csrf',$('#csrf').value);data.set('action',action);return data;}
function fieldInput(name,label,value,type='number',source=null){
 const wrapper=document.createElement('label');wrapper.className='field';
 const caption=document.createElement('span');caption.textContent=label;
 const input=document.createElement('input');input.type=type;input.dataset.field=name;input.value=value??'';
 if(type==='number'){input.min='0';input.step='any';}if(type==='text')input.maxLength=name==='tag'?64:80;
 if(name==='incline_percent')input.max='100';
 if(name==='calories_kcal')input.max='100000';
 if(name==='duration_seconds'){input.max='59';input.step='1';input.inputMode='numeric';}
 if(name==='heart_rate_bpm'){input.min='1';input.max='300';input.step='1';input.inputMode='numeric';}
 if(type==='number'&&name!=='duration_seconds'&&name!=='heart_rate_bpm')input.inputMode='decimal';
 wrapper.append(caption,input);if(typeof WorkoutUnits!=='undefined'&&WorkoutUnits.supported(name))WorkoutUnits.bind(input,name,caption,value,source,100000);return wrapper;
}
function describe(entry){
 const perSet=WorkoutAdvanced.stats(entry);
 const parts=[
  entry.distance_miles!=null?(typeof WorkoutUnits!=='undefined'?WorkoutUnits.format('distance_miles',entry.distance_miles,entry.exercise):entry.distance_miles+' mi'):'',
  WorkoutTrends.formatDuration(entry)||'',
  entry.speed_mph!=null?(typeof WorkoutUnits!=='undefined'?WorkoutUnits.format('speed_mph',entry.speed_mph,entry.exercise):entry.speed_mph+' mph'):'',
  entry.incline_percent!=null?entry.incline_percent+'% incline':'',
  entry.calories_kcal!=null?entry.calories_kcal+' kcal':'',
  entry.heart_rate_bpm!=null?entry.heart_rate_bpm+' bpm':'',
 ];
 if(perSet){
  parts.push(perSet.set_count+' sets',perSet.total_reps+' total reps');
  if(perSet.max_weight_lb!==null){
   parts.push((typeof WorkoutUnits!=='undefined'?WorkoutUnits.format('max_weight_lb',perSet.max_weight_lb):perSet.max_weight_lb+' lb')+' heaviest');
   parts.push((typeof WorkoutUnits!=='undefined'?WorkoutUnits.format('total_volume_lb',perSet.total_volume_lb):perSet.total_volume_lb+' lb')+' volume');
  }
 }else{
  parts.push(entry.sets!=null?entry.sets+' sets':'',
    entry.reps!=null?entry.reps+' reps'+(entry.sets!=null?'/set':''):'',
    entry.weight_lb!=null?(typeof WorkoutUnits!=='undefined'?WorkoutUnits.format('weight_lb',entry.weight_lb):entry.weight_lb+' lb'):'');
 }
 if(Array.isArray(entry.custom_metrics)&&entry.custom_metrics.length)
  parts.push(entry.custom_metrics.length+' custom metric'+(entry.custom_metrics.length===1?'':'s'));
 return parts.filter(Boolean).join(' · ')||'Add measurements below';
}

/**
 * Presentation only: no schema migration or data deletion. A hidden measurement
 * stays in the input and is submitted unchanged when editing an older record.
 */
function visibleFieldsForExercise(exercise){
 const name=String(exercise||'').toLowerCase().trim().replace(/\s+/g,' ');
 if(/tread\s?mill/.test(name)) return ['distance_miles','duration_minutes','duration_seconds','speed_mph','incline_percent','calories_kcal','heart_rate_bpm'];
 if(/^(walking|walk|hiking|running|run|cycling|bike|biking|stationary bike|rowing|row|rowed|rower|row machine|rowing machine|swimming|elliptical|stairs)$/.test(name))
  return ['distance_miles','duration_minutes','duration_seconds','speed_mph','calories_kcal','heart_rate_bpm'];
 if(/^(bench press|deadlift|weight training|weight lifting)$/.test(name))
  return ['weight_lb','reps','sets'];
 if(/^(push-ups|pushups|sit-ups|situps|squats|lunges|crunches|jumping jacks)$/.test(name))
  return ['reps','sets'];
 if(/^(plank|yoga)$/.test(name)) return ['duration_minutes','duration_seconds','sets'];
 return measures.map(([key])=>key); // Unknown/custom exercises can use all existing metrics.
}
/**
 * Hide unrelated fields by default but offer a safe override.
 * Empty/historical values remain in the DOM and are never discarded.
 */
function installExerciseVisibility(grid,exerciseInput){
 const button=document.createElement('button');
 button.type='button';button.className='secondary-action other-metrics';
 button.textContent='Show other measurements';
 button.hidden=true;button.dataset.expanded='no';
 // Keep the expand control alongside measurements, not below notes or photos.
 const detailsStart=Array.from(grid.children).find(label=>
  String(label.tagName).toLowerCase()==='label' &&
  Array.from(label.children).some(child=>['tag','notes','photo','time_local'].includes(
   child.dataset?.field||child.name
  ))
 );
 if(detailsStart)grid.insertBefore(button,detailsStart);
 else grid.append(button);
 const allKeys=new Set(measures.map(([key])=>key));
 function update(){
  const visible=new Set(visibleFieldsForExercise(exerciseInput?.value));
  if(typeof WorkoutUnits!=='undefined'&&WorkoutUnits.setExercise)for(const input of grid.querySelectorAll?.('[data-workout-unit]')||[])WorkoutUnits.setExercise(input,exerciseInput?.value||'');
  let others=0,savedHidden=0;
  for(const label of Array.from(grid.children)){
   if(String(label.tagName).toLowerCase()!=='label')continue;
   const field=Array.from(label.children).find(child=>{
    const key=child.dataset?.field||child.name;
    return allKeys.has(key);
   });
   if(!field)continue;
   const key=field.dataset?.field||field.name;
   const extra=!visible.has(key);
   if(extra){others++;if(field.value!==''&&field.value!=null)savedHidden++;}
   label.hidden=extra&&button.dataset.expanded!=='yes';
  }
  button.hidden=others===0;
  button.textContent=button.dataset.expanded==='yes'?'Hide other measurements':
   'Show other measurements'+(savedHidden?' ('+savedHidden+' saved)':'');
 }
 button.addEventListener('click',()=>{button.dataset.expanded=button.dataset.expanded==='yes'?'no':'yes';update();});
 exerciseInput?.addEventListener('input',()=>{button.dataset.expanded='no';update();});
 update();
 return update;
}
function refreshChartMetrics(){
 const exercise=$('#exerciseFilter').value;
 const allowed=new Set(visibleFieldsForExercise(exercise));
 const existing=entries.filter(record=>record.exercise===exercise);
 const base=measures.filter(([key])=>key!=='duration_seconds' && (allowed.has(key)||existing.some(row=>row[key]!=null)));
 if(existing.some(row=>row.duration_seconds!=null) && !base.some(([key])=>key==='duration_minutes'))
  base.push(['duration_minutes','Duration (minutes)']);
 const detailed=existing.some(row=>Array.isArray(row.sets_detail)&&row.sets_detail.length>0);
 if(detailed)base.push(
  ['set_count','Set count'],['total_reps','Total reps'],
  ['max_weight_lb','Heaviest set (lb)'],['total_volume_lb','Total volume (lb)']
 );
 const known=new Set();
 for(const row of existing){
  if(!Array.isArray(row.custom_metrics))continue;
  for(const metric of row.custom_metrics){
   if(typeof metric?.name!=='string'||typeof metric?.unit!=='string')continue;
   const key=WorkoutAdvanced.customKey(metric.name,metric.unit);
   if(!known.has(key)){
    known.add(key);
    base.push([key,metric.name+(metric.unit?' ('+metric.unit+')':'')]);
   }
  }
 }
 const select=$('#metric'),previous=select.value;
 select.replaceChildren(...base.map(([key,label])=>{
  const option=document.createElement('option');option.value=key;
  option.textContent=typeof WorkoutUnits!=='undefined'?WorkoutUnits.label(key,label,exercise):label;return option;
 }));
 if(base.some(([key])=>key===previous))select.value=previous;
}
function renderReview(suggestions){
 const list=$('#reviewList');list.replaceChildren();$('#sessionTime').value=localTime();
 $('#reviewHeading').textContent=suggestions.length+' exercise'+(suggestions.length===1?'':'s')+' recognized';
 suggestions.forEach(entry=>{
  if(!entry.tag)entry.tag=$('#entryTag').value.trim();
  const card=document.createElement('article');card.className='review-card';
  const top=document.createElement('div');top.className='review-top';
  const left=document.createElement('div'),name=document.createElement('h3');name.textContent=titleCase(entry.exercise);
  const summary=document.createElement('p');summary.textContent=describe(entry);left.append(name,summary);
  const date=document.createElement('span');date.className='date-chip';date.textContent=niceDay(entry.date);top.append(left,date);
  const details=document.createElement('details'),heading=document.createElement('summary');heading.textContent='Edit measurements or date';
  const grid=document.createElement('div');grid.className='field-grid';
  const exerciseField=fieldInput('exercise','Exercise',entry.exercise,'text');
  exerciseField.classList.add('full');
  grid.append(exerciseField,fieldInput('date','Workout date',entry.date,'date'));
  measures.forEach(item=>grid.append(fieldInput(item[0],item[1],entry[item[0]],'number',entry.source_units?.[item[0]])));
  const tagInput=fieldInput('tag','Tracking tag',entry.tag||'','text');tagInput.classList.add('full');grid.append(tagInput);
  const notes=document.createElement('label');notes.className='field full';
  const nt=document.createElement('span');nt.textContent='Notes';
  const ta=document.createElement('textarea');ta.dataset.field='notes';ta.rows=2;ta.maxLength=2000;ta.value=entry.notes||'';
  notes.append(nt,ta);grid.append(notes);
  installExerciseVisibility(grid,exerciseField.children[1]);
  WorkoutAdvanced.attach(grid,entry,exerciseField.children[1]);
  details.append(heading,grid);card.append(top,details);list.append(card);
 });
 $('#review').hidden=false;$('#review').scrollIntoView({behavior:'smooth',block:'nearest'});
}
function collect(){
 return Array.from($('#reviewList').querySelectorAll('.review-card'),card=>{
  const row={};card.querySelectorAll('[data-field]').forEach(input=>{row[input.dataset.field]=input.value;});
  if(!row.exercise.trim())throw Error('Enter an exercise name.');if(!row.date)throw Error('Select an exercise date.');
  if(typeof WorkoutUnits!=='undefined')WorkoutUnits.collect(card,'[data-field]',row);
  Object.assign(row,WorkoutAdvanced.collect(card));
  return row;
 });
}
async function review(){
 const note=$('#note').value.trim();if(!note){message('Describe your workout first.',true);$('#note').focus();return;}
 const button=$('#parseBtn'),epoch=accountEpoch;button.disabled=true;button.textContent='Reading your workout…';
 try{const data=payload('parse_local');data.set('note',note);data.set('today',localDate());
  const result=await api(data);if(epoch!==accountEpoch)return;renderReview(result.suggestions);message('Review the summary, then save. No AI key needed.');
 }catch(e){if(epoch===accountEpoch){$('#review').hidden=true;message(e.message,true);}}
 finally{button.disabled=false;button.textContent='Review workout';}
}
async function retryWithAi(){
 const note=$('#note').value.trim();
 if(!note){message('Describe your workout first.',true);$('#note').focus();return;}
 const ctx=typeof WorkoutAiUI!=='undefined'?WorkoutAiUI.context():null,account=currentAccountScope,epoch=accountEpoch;
 if(!ctx||!account){message('Select an available AI provider in settings first.',true);return;}
 if(!window.confirm('Send this workout description and local date to '+WorkoutAiUI.info()+'? Provider charges may apply.'))return;
 const button=$('#aiParseBtn');button.disabled=true;button.textContent='Asking AI to interpret…';
 try{
  const data=payload('parse_ai');data.set('note',note);data.set('today',localDate());data.set('account_scope',account);data.set('ai_context',JSON.stringify(ctx));
  const result=await api(data);
  if(currentAccountScope!==account||epoch!==accountEpoch)return;
  renderReview(result.suggestions);
  message('AI suggested these details. Confirm each value before saving.');
 }catch(e){if(currentAccountScope===account&&epoch===accountEpoch)message(e.message,true);}
 finally{button.textContent='Try AI interpretation instead (optional)';button.disabled=!button.dataset.enabled;}
}
async function save(rows,photo=null){
 const button=$('#saveBtn');button.disabled=true;button.textContent='Saving…';
 try{const data=payload('save_batch');data.set('entries',JSON.stringify(rows));
  data.set('home_workout',$('#homeWorkout')?.checked?'1':'0');
  if(typeof WorkoutVisitUI!=='undefined')WorkoutVisitUI.attach(rows,data);
  data.set('time_local',$('#sessionTime').value||localTime());data.set('utc_offset',offset());if(photo)data.set('photo',photo);
  const result=await api(data);if($('#homeWorkout'))$('#homeWorkout').checked=false;$('#note').value='';$('#photo').value='';$('#entryTag').value='';$('#review').hidden=true;
  message('Saved '+result.entries.length+' exercise'+(result.entries.length===1?'':'s')+'. Every session counts.');
  await load();window.scrollTo({top:0,behavior:'smooth'});
  return true;
 }catch(e){message(e.message,true);return false;}finally{button.disabled=false;button.textContent='Save workout';}
}
function historyItems(){
 const tag=$('#historyTag').value;
 return entries.slice().filter(e=>!tag||(e.tag||'')===tag)
  .sort((a,b)=>(b.performed_at||b.date).localeCompare(a.performed_at||a.date));
}


/** Existing single-photo records and new arrays coexist without migration. */
function workoutPhotoCount(entry) {
 return (typeof entry.photo==='string' && entry.photo!==''?1:0)+
  (Array.isArray(entry.photos)?entry.photos.filter(name=>typeof name==='string'&&name!=='').length:0);
}
function renderExistingPhotoCount(entry){
 const count=workoutPhotoCount(entry);
 $('#existingPhotos').textContent=count+
  ' picture'+(count===1?'':'s')+' already saved. You can add '+Math.max(0,12-count)+' more.';
 const button=$('#addPhotosButton');button.disabled=count>=12;
 $('#savedPhotos').disabled=count>=12;
}

/** Mobile-readable workout detail view. All user-provided content uses textContent. */
function openWorkoutDetails(id){
 const entry=entries.find(row=>row.id===id);
 if(!entry){message('That workout is no longer available. Refresh your history.',true);return;}
 detailEntryId=id;
 const deleteButton=$('#deleteFromDetail');
 if(deleteButton){const open=historyVisits.some(v=>v.id===entry.visit_id&&v.status!=='finished');deleteButton.disabled=open;deleteButton.textContent=open?'Finish visit to delete exercise':'Delete exercise';}
 const title=$('#detailTitle');title.textContent=titleCase(entry.exercise)+' details';
 $('#detailDate').textContent=niceDay(entry.date)+
  (typeof entry.performed_at==='string'?' · '+entry.performed_at.slice(11,16)+' local time':'')+
  (entry.tag?' · #'+entry.tag:'');
 const region=$('#detailSummary');region.replaceChildren();
 const fact=(label,value)=>{
  const row=document.createElement('div');row.className='detail-fact';
  const term=document.createElement('span');term.className='detail-label';term.textContent=label;
  const amount=document.createElement('strong');amount.textContent=String(value);
  row.append(term,amount);region.append(row);
 };
 const labels={
  distance_miles:['Distance', ' miles'],
  // Seconds are combined with minutes into a single accurate duration value.
  speed_mph:['Speed',' mph'],
  incline_percent:['Treadmill incline','%'],
  calories_kcal:['Calories burned',' kcal'],
  heart_rate_bpm:['Heart rate',' BPM'],
  reps:['Reps (legacy summary)',''],
  sets:['Sets (legacy summary)',''],
  weight_lb:['Weight (legacy summary)',' lb']
 };
 const formattedDuration=WorkoutTrends.formatDuration(entry);
 if(formattedDuration)fact('Duration',formattedDuration);
 Object.entries(labels).forEach(([key,[label,unit]])=>{
  if(entry[key]!==null && entry[key]!==undefined && entry[key]!=='')
   fact(label,typeof WorkoutUnits!=='undefined'&&WorkoutUnits.supported(key)?WorkoutUnits.format(key,entry[key],entry.exercise):entry[key]+unit);
 });
 const stats=WorkoutAdvanced.stats(entry);
 if(stats){
  const heading=document.createElement('h3');heading.textContent='Individual sets';region.append(heading);
  const list=document.createElement('ol');list.className='detail-sets';
  entry.sets_detail.forEach((set,index)=>{
   const item=document.createElement('li');
   const label=document.createElement('span');label.textContent=
    'Set '+(index+1)+': '+(set.weight_lb==null?'Bodyweight':(typeof WorkoutUnits!=='undefined'?WorkoutUnits.format('weight_lb',set.weight_lb):set.weight_lb+' lb'))+' × '+set.reps+' reps';
   item.append(label);
   if(set.note){const note=document.createElement('small');note.textContent=String(set.note);item.append(note);}
   list.append(item);
  });
  region.append(list);
  fact('Total repetitions',stats.total_reps);
  if(stats.max_weight_lb!==null){
   fact('Heaviest set',(typeof WorkoutUnits!=='undefined'?WorkoutUnits.format('max_weight_lb',stats.max_weight_lb):stats.max_weight_lb+' lb'));
   fact('Total lifted volume',(typeof WorkoutUnits!=='undefined'?WorkoutUnits.format('total_volume_lb',stats.total_volume_lb):stats.total_volume_lb+' lb'));
  }
 }
 if(Array.isArray(entry.custom_metrics) && entry.custom_metrics.length){
  const heading=document.createElement('h3');heading.textContent='Additional measurements';region.append(heading);
  entry.custom_metrics.forEach(metric=>{
   if(typeof metric?.name==='string')
    fact(metric.name,String(metric.value??'')+(metric.unit?' '+metric.unit:''));
  });
 }
 if(entry.notes){
  const heading=document.createElement('h3');heading.textContent='Notes';region.append(heading);
  const note=document.createElement('p');note.className='detail-notes';note.textContent=entry.notes;
  region.append(note);
 }
 if(Array.isArray(entry.edit_history) && entry.edit_history.length){
  const history=document.createElement('details');
  const summary=document.createElement('summary');
  summary.textContent='Edit history · '+entry.edit_history.length+' previous version'+
   (entry.edit_history.length===1?'':'s');
  history.append(summary);
  // Read-only audit details: no restoration/write operation.
  entry.edit_history.slice(-10).reverse().forEach(change=>{
   const previous=change.previous;
   if(!previous || typeof previous!=='object')return;
   const paragraph=document.createElement('p');paragraph.className='footnote';
   paragraph.textContent=(change.edited_at||'Edited')+' — '+
    (previous.exercise||'Workout')+' · '+(previous.date||'')+
    ' · '+describe(previous)+(previous.notes?' · '+previous.notes:'');
   history.append(paragraph);
  });
  region.append(history);
 }
 const media=$('#detailImage');media.replaceChildren();media.hidden=true;
 const photoCount=workoutPhotoCount(entry);
 if(photoCount>0){
  const heading=document.createElement('h3');
  heading.textContent='Workout pictures ('+photoCount+')';
  const gallery=document.createElement('div');gallery.className='detail-gallery';
  for(let index=0;index<photoCount;index++){
   const item=document.createElement('figure');item.className='detail-photo';
   const image=document.createElement('img');
   const src='?photo='+encodeURIComponent(id)+'&image='+index;
   image.src=src;image.alt='Private workout picture '+(index+1)+' of '+photoCount;
   image.loading='lazy';
   const fallback=document.createElement('p');
   fallback.className='footnote';fallback.textContent='Picture unavailable. Check private storage.';
   fallback.hidden=true;
   image.addEventListener('error',()=>{image.hidden=true;fallback.hidden=false;});
   const caption=document.createElement('figcaption');
   const link=document.createElement('a');
   link.href=src;link.target='_blank';link.rel='noopener noreferrer';
   link.textContent='Open picture '+(index+1)+' full size';
   caption.append(link);
   item.append(image,fallback,caption);gallery.append(item);
  }
  const privacy=document.createElement('p');privacy.className='footnote';
  privacy.textContent='Pictures are visible only to your authenticated account.';
  media.append(heading,gallery,privacy);media.hidden=false;
 }
 $('#detailPanel').hidden=false;
 $('#detailPanel').scrollIntoView({behavior:'smooth',block:'start'});
}
function closeWorkoutDetails(){
 detailEntryId=null;$('#detailPanel').hidden=true;$('#detailImage').replaceChildren();
}

function renderHistory(){
 const history=historyItems();
 const renderEntry=e=>{
  const li=document.createElement('li'),name=document.createElement('strong');name.textContent=titleCase(e.exercise);
  const day=document.createElement('span');day.textContent=niceDay(e.date);
  const detail=document.createElement('small');detail.textContent=describe(e)+(e.tag?' · #'+e.tag:'')+(workoutPhotoCount(e)?' · '+workoutPhotoCount(e)+' picture'+(workoutPhotoCount(e)===1?'':'s'):'');
  const actions=document.createElement('div');actions.className='history-actions';
  const view=document.createElement('button');view.type='button';view.className='history-edit history-view';
  view.textContent='Details';view.disabled=!e.id;
  view.setAttribute('aria-label','View '+e.exercise+' details from '+niceDay(e.date));
  view.addEventListener('click',()=>openWorkoutDetails(e.id));
  const edit=document.createElement('button');edit.type='button';edit.className='history-edit';
  edit.textContent='Edit';edit.dataset.editId=e.id||'';
  edit.disabled=!e.id||!e._revision;edit.setAttribute('aria-label','Edit '+e.exercise+' from '+niceDay(e.date));
  actions.append(view,edit);
  if(e.edit_history?.at(-1)?.action==='visit_reassign'){
   const undo=document.createElement('button');undo.type='button';undo.className='history-edit';undo.textContent='Undo move';
   undo.addEventListener('click',async()=>{
    if(!window.confirm('Return this exercise to its previous visit grouping? Existing recorded visits remain counted even when empty.'))return;
    undo.disabled=true;
    try{const data=payload('restore_visit_assignment');data.set('visit',JSON.stringify({entry_id:e.id,expected_revision:e._revision}));await api(data);message('Exercise assignment restored.');await load();}
    catch(error){message(error.message,true);undo.disabled=false;}
   });actions.append(undo);
  }
  li.append(name,day,detail,actions);return li;
 };
 const location=$('#historyLocation')?.value||'all';
 const grouped=$('#historyView')?.value==='visits'&&typeof WorkoutVisitClock!=='undefined';
 const tag=$('#historyTag').value;
 const groups=typeof WorkoutVisitClock!=='undefined'?WorkoutVisitClock.historyGroups(entries.slice().sort((a,b)=>(b.performed_at||b.date).localeCompare(a.performed_at||a.date)),historyVisits,historyGrouping,!tag,location).map(g=>({...g,entries:g.entries.filter(e=>!tag||(e.tag||'')===tag)})).filter(g=>!tag||g.entries.length):[];
 const filtered=location==='all'||typeof WorkoutVisitClock==='undefined'?history:groups.flatMap(g=>g.entries);
 const total=grouped?groups.length:filtered.length;
 if(grouped){
  $('#recent').replaceChildren(...(showAllHistory?groups:groups.slice(0,10)).map(g=>{
   const section=document.createElement('li');section.className='history-visit-group';
   const header=document.createElement('strong');header.textContent=niceDay(g.date)+' · '+(g.home?'Home':'Gym')+(g.visit?' · '+WorkoutVisitClock.localStamp(g.visit.started_at).slice(11,16):'');
   const detail=document.createElement('small');detail.textContent=g.entries.length+' exercise'+(g.entries.length===1?'':'s')+(g.visit?.status==='finished'?' · '+WorkoutVisitClock.format(g.visit.elapsed_seconds):g.visit?' · Open visit':' · Historical grouping');
   const nested=document.createElement('ul');nested.className='history-visit-entries';nested.append(...g.entries.map(renderEntry));
   section.append(header,detail,nested);return section;
  }));
 }else $('#recent').replaceChildren(...(showAllHistory?filtered:filtered.slice(0,10)).map(renderEntry));
 const toggle=$('#toggleHistory');toggle.hidden=total<=10;
 toggle.textContent=showAllHistory?'Show latest 10':'View all '+total+(grouped?' visits':' entries');
 $('#empty').hidden=entries.length>0;
}
/**
 * All attendance comes from existing saved workout dates: zero writes or new
 * schema fields. Calculate using the browser's local today and unique dates.
 */
function refreshAttendance(){
 const stats=WorkoutAttendance.calculate(entries,localDate());
 const panel=$('#attendancePanel');panel.hidden=!stats.hasData;
 if(!stats.hasData)return;
 $('#attendanceStart').textContent='Since '+niceDay(stats.firstDate);
 const pairs=[
  ['attendance7',stats.rollingCalendar],
  ['attendanceWeek7',stats.rollingWeekdays],
  ['attendanceOverall',stats.calendar],
  ['attendanceOverallWeek',stats.weekdays]
 ];
 pairs.forEach(([prefix,value])=>{
  $('#'+prefix+'Percentage').textContent=value.percentage.toFixed(1)+'%';
  $('#'+prefix+'Count').textContent=value.attended+' of '+value.eligible+
   (prefix.includes('Week')?' weekdays':' days');
 });
 const streaks=[
  ['attendanceCurrentStreak',stats.calendarStreak.current],
  ['attendanceLongestStreak',stats.calendarStreak.longest],
  ['attendanceCurrentWeekStreak',stats.weekdayStreak.current],
  ['attendanceLongestWeekStreak',stats.weekdayStreak.longest]
 ];
 streaks.forEach(([id,value])=>{$('#'+id).textContent=value+' day'+(value===1?'':'s');});
 const strip=$('#attendanceStrip');
 strip.replaceChildren(...stats.lastSeven.map(item=>{
  const el=document.createElement('div');el.className='attendance-day';
  if(item.attended)el.classList.add('attended');
  else if(!item.weekday)el.classList.add('weekend');
  if(item.today)el.classList.add('today');
  const date=new Date(item.date+'T12:00:00');
  const weekday=document.createElement('span');weekday.className='attendance-dayname';
  weekday.textContent=date.toLocaleDateString(undefined,{weekday:'short'});
  const mark=document.createElement('span');mark.className='attendance-mark';
  mark.textContent=item.attended?'✓':(item.weekday?'·':'–');
  const day=document.createElement('span');day.className='attendance-daynumber';
  day.textContent=String(date.getDate());
  el.setAttribute('aria-label',date.toLocaleDateString(undefined,{
   weekday:'long',month:'long',day:'numeric',year:'numeric'})+
   ': '+(item.attended?'workout recorded':item.weekday?'no workout recorded':'weekend, no workout recorded'));
  el.append(weekday,mark,day);
  return el;
 }));
}

function refresh(){
 refreshAttendance();
 $('#sessions').textContent=new Set(entries.map(e=>e.session_id||e.date)).size;
 $('#count').textContent=entries.length;
 const timed=WorkoutTrends.allDurationSeries(entries);
 $('#minutes').textContent=(timed.total||0).toFixed(1);
 const distance=entries.reduce((v,e)=>v+(Number(e.distance_miles)||0),0);
 $('#miles').textContent=(typeof WorkoutUnits!=='undefined'?WorkoutUnits.value('distance_miles',distance):distance).toFixed(2);
 if($('#milesLabel')&&typeof WorkoutUnits!=='undefined')$('#milesLabel').textContent=WorkoutUnits.mode()==='metric'?'Total kilometers':'Total miles';
 const selectedTag=$('#historyTag').value,tagSelect=$('#historyTag');
 const tags=[...new Set(entries.map(e=>e.tag||'').filter(Boolean))].sort();
 tagSelect.replaceChildren(...[{'value':'','label':'All tags'},...tags.map(value=>({value,label:'#'+value}))].map(item=>{
  const opt=document.createElement('option');opt.value=item.value;opt.textContent=item.label;return opt;
 }));
 if(tags.includes(selectedTag))tagSelect.value=selectedTag;
 renderHistory();
 const kinds=[...new Set(entries.map(e=>e.exercise))].sort(),select=$('#exerciseFilter'),old=select.value;
 select.replaceChildren(...kinds.map(k=>{const o=document.createElement('option');o.value=k;o.textContent=titleCase(k);return o;}));
 if(kinds.includes(old))select.value=old;
 $('#trendPanel').hidden=kinds.length===0;refreshChartMetrics();draw();
 // Unlike exercise-specific trends, this separate chart includes all timed
 // records, regardless of the Exercise or Tracking tag selectors above.
 $('#allDurationPanel').hidden=timed.points.length===0;
 if(timed.points.length)drawAllDuration();
}
function editField(name,label,value,type='number',source=null){
 const input=fieldInput(name,label,value,type,source);
 if(name==='exercise'||name==='tag')input.classList.add('full');
 return input;
}
function beginEdit(id){
 const entry=entries.find(e=>e.id===id);
 if(!entry||!entry._revision){message('Entry no longer available. Refresh the page.',true);return;}
 editingId=id;editingRevision=entry._revision;
 const grid=$('#editFields');grid.replaceChildren();
 const exerciseField=editField('exercise','Exercise',entry.exercise,'text');
 grid.append(exerciseField,editField('date','Workout date',entry.date,'date'));
 measures.forEach(([key,label])=>grid.append(editField(key,label,entry[key],'number',entry.source_units?.[key])));
 grid.append(editField('tag','Tracking tag (optional)',entry.tag||'','text'));
 const notes=document.createElement('label');notes.className='field full';
 const nt=document.createElement('span');nt.textContent='Notes';
 const textarea=document.createElement('textarea');textarea.rows=3;textarea.dataset.field='notes';textarea.maxLength=2000;textarea.value=entry.notes||'';
 notes.append(nt,textarea);grid.append(notes);
 const match=typeof entry.performed_at==='string'?
  /^\d{4}-\d{2}-\d{2}T(\d{2}:\d{2}):\d{2}([+-]\d{2}:\d{2})$/.exec(entry.performed_at):null;
 grid.append(editField('time_local','Local time (optional)',match?match[1]:'','time'));
 const timezone=document.createElement('input');timezone.type='hidden';timezone.dataset.field='utc_offset';
 timezone.value=match?match[2]:offset();grid.append(timezone);
 installExerciseVisibility(grid,exerciseField.children[1]);
 WorkoutAdvanced.attach(grid,entry,exerciseField.children[1]);
 renderExistingPhotoCount(entry);
 $('#savedPhotos').value='';
 $('#photoStatus').textContent='';
 $('#editPanel').hidden=false;$('#editStatus').textContent='Original entry and changes are kept in your private workout history.';
 $('#editPanel').scrollIntoView({behavior:'smooth',block:'nearest'});
}
function closeEdit(){
 editingId=null;editingRevision=null;$('#editPanel').hidden=true;$('#editFields').replaceChildren();
}
async function uploadSavedPhotos(){
 const fileInput=$('#savedPhotos'),files=Array.from(fileInput.files||[]);
 if(!editingId||!editingRevision){$('#photoStatus').textContent='Open a saved workout to attach pictures.';return;}
 if(!files.length){$('#photoStatus').textContent='Choose pictures to add.';return;}
 if(files.length>5){$('#photoStatus').textContent='Select up to five pictures at a time.';return;}
 if(files.some(file=>file.size===0||file.size>5*1024*1024)){
  $('#photoStatus').textContent='Each picture must be between 1 byte and 5 MB.';return;
 }
 const existing=entries.find(e=>e.id===editingId);
 if(!existing||workoutPhotoCount(existing)+files.length>12){
  $('#photoStatus').textContent='This workout has a limit of 12 pictures.';return;
 }
 const btn=$('#addPhotosButton'),csrf=payload('append_photos');
 csrf.set('entry_id',editingId);csrf.set('expected_revision',editingRevision);
 files.forEach(file=>csrf.append('photos[]',file,file.name));
 btn.disabled=true;btn.textContent='Uploading pictures…';
 try{
  const result=await api(csrf);
  editingRevision=result.entry._revision;
  fileInput.value='';
  $('#photoStatus').textContent=result.attached+' picture'+(result.attached===1?'':'s')+' saved.';
  await load();
  renderExistingPhotoCount(result.entry);
  message('Pictures attached to the selected workout. No existing pictures were replaced.');
 }catch(err){
  $('#photoStatus').textContent=err.message;
  if(/changed elsewhere|edited elsewhere|reload/i.test(err.message)){
   message('Workout changed since the editor opened. Refresh and try again.',true);
  }
 }finally{
  btn.textContent='Add selected pictures';
  const current=entries.find(e=>e.id===editingId);
  btn.disabled=!current||workoutPhotoCount(current)>=12;
 }
}

async function submitEdit(){
 if(!editingId||!editingRevision)return;
 const button=$('#confirmEdit'),row={};
 $('#editFields').querySelectorAll('[data-field]').forEach(input=>{row[input.dataset.field]=input.value;});
 // Old records without heart rate must remain unchanged unless the user enters one.
 for(const optional of ['heart_rate_bpm','duration_seconds']){
  if(row[optional]==='' && editingId){
   const original=entries.find(entry=>entry.id===editingId);
   if(original && !Object.prototype.hasOwnProperty.call(original,optional))
    delete row[optional];
  }
 }
 if(!row.time_local){delete row.time_local;delete row.utc_offset;}
 try{if(typeof WorkoutUnits!=='undefined')WorkoutUnits.collect($('#editFields'),'[data-field]',row);Object.assign(row,WorkoutAdvanced.collect($('#editFields')));}catch(e){$('#editStatus').textContent=e.message;return;}
 if(!row.exercise.trim()||!row.date){$('#editStatus').textContent='Exercise and date are required.';return;}
 button.disabled=true;button.textContent='Saving changes…';
 try{
  const data=payload('edit_entry');data.set('entry_id',editingId);
  data.set('expected_revision',editingRevision);data.set('entry',JSON.stringify(row));
  await api(data);
  closeEdit();message('Updated only the selected workout. Previous values remain in its edit history.');
  await load();
 }catch(e){
  $('#editStatus').textContent=e.message;
  if(e.message.toLowerCase().includes('changed elsewhere'))message('This entry was changed in another session. Refresh before editing.',true);
 }finally{button.disabled=false;button.textContent='Save changes to this entry';}
}
/**
 * Additive measurements can be viewed per-session, running total, or both.
 * Heart rate, speed, weight, and incline remain per-session only: adding them
 * would not describe fitness progress. Existing JSON is never changed.
 */
function draw(){return drawWorkoutChart(false);}
function drawAllDuration(){return drawWorkoutChart(true);}
function drawWorkoutChart(allDurations){
 const canvas=$(allDurations?'#allDurationChart':'#chart');
 // Use the *displayed* CSS width instead of shrinking a fixed 650px bitmap
 // onto a 300px phone. Scale drawing pixels for sharp Retina labels.
 const cssWidth=Math.max(240,Math.round(canvas.getBoundingClientRect?.().width||canvas.clientWidth||canvas.width));
 const cssHeight=cssWidth<450?265:290;
 const ratio=typeof window!=='undefined'?Math.min(2,Math.max(1,window.devicePixelRatio||1)):1;
 const pixelWidth=Math.round(cssWidth*ratio),pixelHeight=Math.round(cssHeight*ratio);
 if(canvas.width!==pixelWidth)canvas.width=pixelWidth;
 if(canvas.height!==pixelHeight)canvas.height=pixelHeight;
 if(canvas.style)canvas.style.height=cssHeight+'px';
 const ctx=canvas.getContext('2d');
 if(typeof ctx.setTransform==='function')ctx.setTransform(ratio,0,0,ratio,0,0);
 ctx.clearRect(0,0,cssWidth,cssHeight);
 const metric=allDurations?'duration_minutes':$('#metric').value;
 const exercise=allDurations?'all exercises':$('#exerciseFilter').value;
 const tag=allDurations?'':$('#historyTag').value;
 const data=allDurations?WorkoutTrends.allDurationSeries(entries):
  WorkoutTrends.chartSeries(entries,exercise,metric,tag,WorkoutAdvanced.metricValue);
 const convert=typeof WorkoutUnits!=='undefined'&&WorkoutUnits.supported(metric);
 const points=convert?data.points.map(p=>({...p,individual:WorkoutUnits.value(metric,p.individual,exercise),running:WorkoutUnits.value(metric,p.running,exercise)})):data.points;
 const total=convert?WorkoutUnits.value(metric,data.total,exercise):data.total;
 const select=$(allDurations?'#allDurationMode':'#trendMode');
 const scope=$(allDurations?'#allDurationScope':'#trendScope');
 const modeLabel=$(allDurations?'#allDurationModeLabel':'#trendModeLabel');
 const available=data.additive;
 select.disabled=!available;
 modeLabel.hidden=!available;
 scope.textContent=allDurations?
  'All logged exercise types and tags are included. Only workouts with recorded minutes count.':
  available?
   'Running total adds the selected measurement across these '+exercise+' workouts'+(tag?' tagged #'+tag:'')+'.':
   'This metric is a rate or measurement, not an additive total. Showing each workout only.';
 const mode=available?select.value:'individual';
 const series=[];
 if(mode==='both'||mode==='individual')series.push({key:'individual',label:'Each workout',color:'#59dbc3'});
 if(available && (mode==='both'||mode==='running'))series.push({key:'running',label:'Running total',color:'#e2b56e'});
 const legend=$(allDurations?'#allDurationLegend':'#trendLegend');legend.replaceChildren(...series.map(item=>{
  const span=document.createElement('span');span.className='trend-key';
  const swatch=document.createElement('span');swatch.className='trend-swatch';
  swatch.style.backgroundColor=item.color;swatch.setAttribute('aria-hidden','true');
  span.append(swatch,document.createTextNode(item.label));
  return span;
 }));
 const dateRange=$(allDurations?'#allDurationDateRange':'#chartDateRange');
 if(!points.length){
  dateRange.textContent='';
  $(allDurations?'#allDurationSummary':'#trend').textContent=allDurations?'No timed workouts recorded yet.':'Choose a logged measurement to see its trend.';
  return;
 }
 dateRange.textContent=points.length===1?
  'Workout date: '+niceDay(points[0].date):
  'Workout dates: '+niceDay(points[0].date)+' – '+niceDay(points.at(-1).date);
 // Keep data point markers comfortably INSIDE the plotted region. Previously
 // the first point was drawn directly on top of the vertical Y axis.
 const top=22,bottom=cssHeight-55,right=cssWidth-12;
 const values=points.flatMap(point=>series.map(item=>point[item.key]));
 let low=Math.min(0,...values),high=Math.max(...values);
 if(high===low)high=low+1;
 else high+=Math.max((high-low)*.12,.01); // room above the highest dot
 const axisText=value=>Number(value.toFixed(Math.abs(value)<1?2:Math.abs(value)<10?1:0)).toLocaleString('en-US',{maximumFractionDigits:2});
 const ticks=Array.from({length:5},(_,i)=>low+(high-low)*i/4);
 ctx.font=(cssWidth<350?'11px':'12px')+' system-ui';
 const left=Math.max(39,Math.ceil(Math.max(...ticks.map(value=>ctx.measureText(axisText(value)).width)))+13);
 const inset=Math.max(18,Math.min(26,cssWidth*.06));
 const pointLeft=left+inset,pointRight=right-inset;
 // Draw light horizontal guides first, then a more distinct left axis.
 for(let i=0;i<ticks.length;i++){
  const value=ticks[i],y=bottom-i*(bottom-top)/(ticks.length-1);
  ctx.fillStyle='#b8ced9';ctx.fillText(axisText(value),6,y+4);
  ctx.strokeStyle='#263f51';ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(right,y);ctx.stroke();
 }
 ctx.strokeStyle='#638697';ctx.lineWidth=1.4;
 ctx.beginPath();ctx.moveTo(left,top);ctx.lineTo(left,bottom);ctx.lineTo(right,bottom);ctx.stroke();
 const xPositions=points.map((_,i)=>
  pointLeft+(pointRight-pointLeft)*(points.length===1?.5:i/(points.length-1)));
 const yPosition=value=>bottom-(value-low)/(high-low)*(bottom-top);
 for(const item of series){
  const coords=points.map((point,i)=>({x:xPositions[i],y:yPosition(point[item.key])}));
  ctx.strokeStyle=item.color;ctx.lineWidth=2.8;ctx.beginPath();
  coords.forEach((point,i)=>i?ctx.lineTo(point.x,point.y):ctx.moveTo(point.x,point.y));
  ctx.stroke();ctx.fillStyle=item.color;
  coords.forEach(point=>{
   ctx.beginPath();ctx.arc(point.x,point.y,4.5,0,Math.PI*2);ctx.fill();
  });
 }
 // Label every DISTINCT logged date that can fit; never force labels to
 // overlap on small screens. Tick marks align with the actual data markers.
 const dates=WorkoutTrends.chartDateTicks(points,xPositions,text=>ctx.measureText(text).width);
 ctx.font=(cssWidth<350?'11px':'12px')+' system-ui';
 for(const tick of dates){
  ctx.strokeStyle='#638697';ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(tick.x,bottom);ctx.lineTo(tick.x,bottom+5);ctx.stroke();
  ctx.fillStyle='#bed0dc';
  const width=ctx.measureText(tick.label).width;
  ctx.fillText(tick.label,tick.x-width/2,bottom+23);
 }
 const first=points[0].individual,last=points.at(-1).individual;
 const change=last-first;
 const pretty=value=>Number(value.toFixed(2)).toLocaleString(undefined,{maximumFractionDigits:2});
 const unit=convert?' '+WorkoutUnits.unit(metric,exercise):metric==='duration_minutes'?' min':metric==='distance_miles'?' mi':
  metric==='calories_kcal'?' kcal':metric==='total_volume_lb'?' lb':'';
 const summary=$(allDurations?'#allDurationSummary':'#trend');
 summary.textContent=allDurations?
  points.length+' timed workout'+(points.length===1?'':'s')+
   ' · Latest '+pretty(last)+' min · Overall '+pretty(total)+' min ('+
   pretty(total/60)+' hours)':
  points.length+' workouts · Latest '+pretty(last)+unit+
   ' · First '+pretty(first)+unit+' · Change '+(change>0?'+':'')+pretty(change)+unit+
   (available?' · Running total '+pretty(total)+unit:'');
}

function visibilityMessage(text,error=false){message(text,error);const n=$('#historyVisibilityStatus');if(n){n.textContent=text;n.classList.toggle('error',error);}}
async function changeVisibility(entry,deleted){
 if(visibilityBusy||!currentAccountScope||!entry?._revision)return;
 const scope=currentAccountScope;visibilityBusy=true;
 try{
  const data=payload(deleted?'delete_entry':'restore_entry');data.set('entry_id',entry.id);data.set('expected_revision',entry._revision);data.set('account_scope',scope);
  await api(data);if(scope!==currentAccountScope)return;
  if(deleted&&detailEntryId===entry.id)closeWorkoutDetails();
  if(deleted&&editingId===entry.id)closeEdit();
  await load();if(scope===currentAccountScope)visibilityMessage(deleted?'Exercise moved to recoverable history.':'Exercise restored.');
 }catch(e){if(scope===currentAccountScope)visibilityMessage(e.message,true);}
 finally{visibilityBusy=false;}
}
function renderDeletedHistory(){
 const region=$('#deletedHistoryRows'),details=$('#deletedHistory');if(!region||!details)return;
 details.hidden=deletedEntries.length===0;region.replaceChildren();
 for(const entry of deletedEntries){
  const row=document.createElement('div');row.className='dashboard-measurement-row';
  const title=document.createElement('p');title.textContent=titleCase(entry.exercise)+' · '+niceDay(entry.date);
  const restore=document.createElement('button');restore.type='button';restore.className='secondary-action';restore.textContent='Restore exercise';
  restore.addEventListener('click',()=>changeVisibility(entry,false));row.append(title,restore);region.append(row);
 }
}

// Clear only unsaved DOM drafts when the authenticated account actually changes.
// Persisted offline outboxes remain managed separately by account scope.
function clearAccountDrafts(){
 for(const id of ['#note','#entryTag','#photo','#savedPhotos','#sessionTime']){const n=$(id);if(n)n.value='';}
 const home=$('#homeWorkout');if(home)home.checked=false;
 const review=$('#review');if(review)review.hidden=true;
 $('#reviewList')?.replaceChildren();$('#reviewHeading').textContent='Review exercises';
 closeEdit();closeWorkoutDetails();$('#detailSummary')?.replaceChildren();
 for(const id of ['#detailDate','#photoStatus','#existingPhotos','#editStatus']){const n=$(id);if(n)n.textContent='';}
 $('#detailTitle').textContent='Workout details';
 $('#manualForm')?.reset();bindManualUnits();manualAdvanced?.reset();$('#manualDate').value=localDate();
 const exercise=$('#manualForm [name="exercise"]');if(exercise)exercise.dispatchEvent(new Event('input'));
 message('Account changed. Unsaved screen drafts were cleared; pending offline records remain scoped to their original account.');
}
let loadSequence=0,accountEpoch=0;
async function load(){const sequence=++loadSequence;try{const data=await api();if(sequence!==loadSequence)return false;const nextScope=data.account_scope||null;if(currentAccountScope&&currentAccountScope!==nextScope){++accountEpoch;clearAccountDrafts();}entries=data.entries;currentAccountScope=nextScope;deletedEntries=data.deleted_entries||[];historyVisits=data.visits||[];historyGrouping=data.membership?.legacy_grouping||'session';$('#csrf').value=data.csrf;
 if(typeof WorkoutUnits!=='undefined'){
  const oldMode=WorkoutUnits.mode();WorkoutUnits.setMode(data.dashboard?.units||'us');
  if(oldMode!==WorkoutUnits.mode()&&!$('#review').hidden){
   for(const card of $('#reviewList').querySelectorAll('.review-card')){
    try{const row={};card.querySelectorAll('[data-field]').forEach(input=>{row[input.dataset.field]=input.value;});WorkoutUnits.collect(card,'[data-field]',row);Object.assign(row,WorkoutAdvanced.collect(card));card.querySelector('.review-top p').textContent=describe(row);}catch(_){card.querySelector('.review-top p').textContent='Check measurements in the selected units.';}
   }
  }
 }
 if(typeof WorkoutOffline!=='undefined')WorkoutOffline.load(data);
 if(typeof WorkoutImportUI!=='undefined')WorkoutImportUI.load(data);
 if(typeof WorkoutMembershipUI!=='undefined')WorkoutMembershipUI.load(data,localDate());
 if(typeof WorkoutVisitUI!=='undefined')WorkoutVisitUI.load(data);
 if(typeof WorkoutLiveSetsUI!=='undefined')WorkoutLiveSetsUI.load(data);
 if(typeof WorkoutPlannerUI!=='undefined')WorkoutPlannerUI.load(data);
 const retry=$('#aiParseBtn');retry.dataset.enabled=data.ai_available?'yes':'';
 retry.disabled=!data.ai_available;
 $('#aiHint').textContent=data.demo_mode?'AI is not available in demo sessions.':data.ai_available
  ?'AI fallback is configured. Select it only when the local interpretation needs another try. Your description will be sent to your configured AI provider.'
  :'AI fallback is optional and disabled. Select an available provider in AI settings.';
 if(typeof WorkoutAiUI!=='undefined')WorkoutAiUI.load(data);
 $('#backupCsrf').value=data.csrf;
 if($('#csvCsrf'))$('#csvCsrf').value=data.csrf;
 $('#backupBtn').disabled=!data.backup_available;
 $('#backupStatus').textContent=data.backup_available
  ?'This ZIP contains workout records, edit history, attached photos, and membership, visit, planner and dashboard data when present. Store it privately.'
  :'ZIP exports are unavailable on this server; PHP ZipArchive must be enabled.';
 refresh();
 if(typeof WorkoutDashboardUI!=='undefined')WorkoutDashboardUI.load(data,localDate());
 if(detailEntryId && !$('#detailPanel').hidden){if(entries.some(e=>e.id===detailEntryId))openWorkoutDetails(detailEntryId);else closeWorkoutDetails();}
 renderDeletedHistory();
 return true;
 }catch(e){if(sequence===loadSequence)message(e.message,true);return false;}}
if(typeof WorkoutAiUI!=='undefined')WorkoutAiUI.init((route,input,account)=>{
 const body=payload(route);body.set('account_scope',account);body.set('ai_input',JSON.stringify(input));return api(body);
},load);
$('#dateLabel').textContent=new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'});
$('#parseBtn').addEventListener('click',review);
$('#aiParseBtn').addEventListener('click',retryWithAi);
$('#note').addEventListener('input',()=>{$('#review').hidden=true;});
$('#saveBtn').addEventListener('click',()=>{try{save(collect(),$('#photo').files[0]||null);}catch(e){message(e.message,true);}});
$('#exerciseFilter').addEventListener('change',()=>{refreshChartMetrics();draw();});$('#metric').addEventListener('change',draw);$('#trendMode').addEventListener('change',draw);
$('#allDurationMode').addEventListener('change',drawAllDuration);
$('#historyTag').addEventListener('change',()=>{showAllHistory=false;renderHistory();draw();});
for(const id of ['#historyLocation','#historyView'])$(id)?.addEventListener('change',()=>{showAllHistory=false;renderHistory();});
if(typeof window!=='undefined')window.addEventListener('resize',()=>{
 if(!entries.length)return;
 if(!$('#trendPanel').hidden)draw();
 if(!$('#allDurationPanel').hidden)drawAllDuration();
});
$('#toggleHistory').addEventListener('click',()=>{showAllHistory=!showAllHistory;renderHistory();});
$('#recent').addEventListener('click',e=>{const button=e.target.closest('[data-edit-id]');if(button)beginEdit(button.dataset.editId);});
$('#editForm').addEventListener('submit',e=>{e.preventDefault();submitEdit();});
$('#cancelEdit').addEventListener('click',closeEdit);
$('#photosForm').addEventListener('submit',event=>{event.preventDefault();uploadSavedPhotos();});
$('#savedPhotos').addEventListener('change',()=>{
 const current=entries.find(e=>e.id===editingId);
 const files=$('#savedPhotos').files||[];
 $('#addPhotosButton').disabled=!files.length||!current||workoutPhotoCount(current)+files.length>12;
});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)return;
 if(entries.length)refreshAttendance();if(typeof WorkoutMembershipUI!=='undefined')WorkoutMembershipUI.refresh(localDate());if(typeof WorkoutVisitUI!=='undefined')WorkoutVisitUI.refresh();
 // Do not replace in-progress forms when returning from another app or tab.
 const editing=$('#editPanel')?.hidden===false||$('#review')?.hidden===false||$('details[open]')||document.activeElement?.matches?.('input,textarea,select');
 if(!editing&&typeof WorkoutVisitUI!=='undefined')load();
});
$('#closeDetail').addEventListener('click',closeWorkoutDetails);
$('#editFromDetail').addEventListener('click',()=>{if(detailEntryId)beginEdit(detailEntryId);});
$('#deleteFromDetail')?.addEventListener('click',()=>{const entry=entries.find(e=>e.id===detailEntryId);if(entry&&window.confirm('Delete this exercise from your statistics? You can restore it from deleted exercise history.'))changeVisibility(entry,true);});

$('#backupForm').addEventListener('submit',()=>{$('#backupStatus').textContent='Preparing your private backup download…';});
$('#manualForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const form=e.currentTarget,fd=new FormData(form),row=Object.fromEntries(fd.entries());
 const file=fd.get('photo'),photo=file instanceof File&&file.size?file:null;
 delete row.photo;row.date=row.date||localDate();$('#sessionTime').value=localTime();
 try{if(typeof WorkoutUnits!=='undefined')WorkoutUnits.collect(form,'[name]',row);Object.assign(row,WorkoutAdvanced.collect($('#manualForm .field-grid')));}
 catch(err){message(err.message,true);return;}
 const saved=await save([row],photo);
 if(saved){form.reset();bindManualUnits();manualAdvanced?.reset();$('#manualDate').value=localDate();if(typeof WorkoutVisitUI!=='undefined')WorkoutVisitUI.syncDate();}
});
function bindManualUnits(){
 if(typeof WorkoutUnits==='undefined')return;
 for(const key of ['distance_miles','speed_mph','weight_lb']){
  const input=$('#manualForm [name="'+key+'"]');
  if(input)WorkoutUnits.bind(input,key,input.closest('label').querySelector('span'),null,null,100000);
 }
}
bindManualUnits();
$('#manualDate').value=localDate();
installExerciseVisibility($('#manualForm .field-grid'),$('#manualForm [name="exercise"]'));
manualAdvanced=WorkoutAdvanced.attach($('#manualForm .field-grid'),{},$('#manualForm [name="exercise"]'));
// Keep the mobile dashboard focused: one major section is visible at a time.
const sectionNav=document.getElementById('sectionNav');
if(sectionNav){
 // dashboardCards is a layout wrapper in the legacy markup and can contain
 // history/membership panels. Never hide the wrapper itself; hide only the
 // cards that belong to the Dashboard section.
 const sectionGroups={activity:['#plannerPanel','section[aria-labelledby="visitTitle"]','section[aria-labelledby="logTitle"'],dashboard:['#workoutTotals','#attendancePanel','#recapPanel','#measurementPanel'],history:['#progressPanel'],membership:['#membershipPanel'],settings:['#dashboardControls','#aiPanel']};
 const activeSectionKey='workout-tracker-active-section';
 const activateSection=name=>{if(!sectionGroups[name])name='activity';document.body.dataset.activeSection=name;try{localStorage.setItem(activeSectionKey,name);}catch(_){}const dashboard=document.querySelector('#dashboardCards');if(dashboard)dashboard.hidden=false;for(const [group,selectors] of Object.entries(sectionGroups))for(const selector of selectors){const node=document.querySelector(selector);if(node)node.classList.toggle('section-hidden',group!==name);}const activeSelectors=sectionGroups[name]||[];for(const selector of activeSelectors){const node=document.querySelector(selector);if(!node)continue;node.hidden=false;node.classList.remove('section-hidden');for(let parent=node.parentElement;parent&&parent!==document.body;parent=parent.parentElement){parent.hidden=false;parent.classList.remove('section-hidden');}}sectionNav.querySelectorAll('button[data-section]').forEach(button=>button.setAttribute('aria-selected',String(button.dataset.section===name)));sectionNav.scrollLeft=0;window.scrollTo({top:0,behavior:'smooth'});};
 sectionNav.addEventListener('click',event=>{const button=event.target.closest('button[data-section]');if(button)activateSection(button.dataset.section);});
 let initialSection='activity';try{const saved=localStorage.getItem(activeSectionKey);if(saved&&sectionGroups[saved])initialSection=saved;}catch(_){}
 activateSection(initialSection);
}
if(typeof WorkoutVisitUI!=='undefined')WorkoutVisitUI.init(input=>{const data=payload(input.transition==='reassign_entries'?'reassign_visit_entries':'visit_transition');data.set('visit',JSON.stringify(input));return api(data);},load);
if(typeof WorkoutLiveSetsUI!=='undefined')WorkoutLiveSetsUI.init((input,kind='log_live_set',scope=null)=>{const data=payload(kind);data.set('set',JSON.stringify(input));if(scope)data.set('account_scope',scope);return api(data);},load);
if(typeof WorkoutPlannerUI!=='undefined')WorkoutPlannerUI.init((input,scope)=>{const data=payload('planner_action');data.set('planner',JSON.stringify({...input,today:localDate()}));data.set('account_scope',scope);return api(data);},load);
if(typeof WorkoutOffline!=='undefined')WorkoutOffline.init();
if(typeof WorkoutImportUI!=='undefined')WorkoutImportUI.init((action,input,scope)=>{const data=payload(action);data.set('account_scope',scope);for(const [key,value] of Object.entries(input))data.set(key,value);return api(data);},load);
if(typeof WorkoutDashboardUI!=='undefined')WorkoutDashboardUI.init((input,scope)=>{const data=payload('dashboard_action');data.set('dashboard',JSON.stringify({...input,today:localDate()}));data.set('account_scope',scope);return api(data);},load);
load();

