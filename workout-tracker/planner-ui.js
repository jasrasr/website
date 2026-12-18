/* File Name: planner-ui.js
Author: Jason Lamb (with help from ChatGPT)
Description: Mobile queue, daily agenda and adaptive workout UI.
Revision: 1.0.0 | Created 2026-12-18 | Modified 2026-12-18 */
'use strict';
const WorkoutPlannerUI=(()=>{
 const el=id=>document.getElementById(id),name=s=>String(s).replace(/\b\w/g,c=>c.toUpperCase());
 const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const reasons=[['','Not specified'],['time','Ran out of time'],['equipment','Equipment unavailable'],['exhaustion','Exhaustion'],['unable','Attempted but unable'],['discomfort','Discomfort'],['other','Other']];
 const levels=[['0','0 · Maintain'],['1','1 · Light'],['2','2 · Moderate'],['3','3 · Higher (bounded)']];
 const choices=values=>values.map(v=>[String(v),String(v)]);
 const durations=choices([15,30,45,60,75,90,105,120]).map(([v])=>[v,v+' min']);
 const templates={a:'Lower body + cardio',b:'Upper body + cardio',c:'Full body + cardio'};
 let state=null,scope=null,post=null,refresh=null,busy=false,dirty=false,queued=null,signature='';
 function select(opts,value,aria){const s=node('select');for(const [v,l] of opts){const o=node('option',l);o.value=v;s.append(o);}s.value=String(value??'');if(aria)s.setAttribute('aria-label',aria);return s;}
 function input(type,value='',max){const n=node('input');n.type=type;n.value=value;if(max)n.maxLength=max;return n;}
 function field(label,control){const l=node('label',null,'field');l.append(node('span',label),control);if(!control.hasAttribute('aria-label'))control.setAttribute('aria-label',label);return l;}
 function button(label,fn,primary=false){const b=node('button',label,primary?'primary':'secondary-action');b.type='button';b.disabled=busy;b.addEventListener('click',fn);return b;}
 function detail(title,content){const d=node('details');d.append(node('summary',title),content);return d;}
 function paragraph(text,cls='footnote'){return node('p',text,cls);}
 function row(...items){const r=node('div',null,'planner-actions');r.append(...items);return r;}
 function grid(...items){const r=node('div',null,'field-grid');r.append(...items);return r;}
 function flag(label,checked){const c=input('checkbox');c.checked=checked;const l=node('label',null,'membership-home');l.append(c,document.createTextNode(' '+label));return [l,c];}
 function targetText(item){
  const t=item.target;
  if(item.caution)return 'Pause this exercise; see guidance.';
  if(item.kind==='cardio')return [t.minutes+' min',t.speed_mph!=null?(typeof WorkoutUnits!=='undefined'?WorkoutUnits.format('speed_mph',t.speed_mph):t.speed_mph+' mph'):'comfortable pace',t.incline_percent!=null?t.incline_percent+'% incline':'',t.resistance?'resistance '+t.resistance.value+' '+t.resistance.unit:''].filter(Boolean).join(' · ');
  return t.sets+' × '+t.reps+' reps'+(item.kind==='weighted'?(t.weight_lb!=null?' · '+(typeof WorkoutUnits!=='undefined'?WorkoutUnits.format('weight_lb',t.weight_lb):t.weight_lb+' lb'):' · choose comfortable load'):'');
 }
 function guidance(item){
  const w=node('div',null,'planner-guidance');
  w.append(paragraph(item.explanation),paragraph('Preferred intensity '+item.preferred+' · Effective '+item.effective));
  if(item.prior?.length){
   const l=node('ul',null,'planner-prior');
   for(const p of item.prior){
    const actual=item.kind==='cardio'?Math.floor(p.seconds/60)+':'+String(Math.round(p.seconds%60)).padStart(2,'0')+' min'+(p.speed_mph!=null?' / '+(typeof WorkoutUnits!=='undefined'?WorkoutUnits.format('speed_mph',p.speed_mph):p.speed_mph+' mph'):'')+(p.distance_miles!=null?' / '+(typeof WorkoutUnits!=='undefined'?WorkoutUnits.format('distance_miles',p.distance_miles):p.distance_miles+' mi'):'')+(p.resistance?' / resistance '+p.resistance.value+' '+p.resistance.unit:''):
      p.sets+' sets · '+p.reps+' min reps'+(p.weight_lb!=null?' · '+(typeof WorkoutUnits!=='undefined'?WorkoutUnits.format('weight_lb',p.weight_lb):p.weight_lb+' lb')+' minimum':'');
    l.append(node('li',p.date+' — '+actual+' · effort '+(p.effort||'not reported')));
   }
   w.append(l);
  }
  return detail('Why this target?',w);
 }
 function message(m,error=false){const p=el('plannerMessage');p.textContent=m;p.classList.toggle('error',error);}
 async function act(input){
  if(busy||!state||!scope)return;
  const account=scope,revision=state.revision;busy=true;
  const controls=[...el('plannerBody').querySelectorAll('button,input,select,textarea')].filter(n=>!n.disabled);
  controls.forEach(n=>n.disabled=true);message('Saving planner…');
  try{
   await post({...input,revision},account);
   if(scope!==account)return;
   dirty=false;queued=null;signature='';busy=false;
   const ok=await refresh();
   if(scope!==account)return;
   message(ok?'Planner saved.':'Saved. Reload to confirm the latest planner.');
  }catch(e){if(scope===account){message(e.message,true);dirty=true;}}
  finally{if(scope===account){busy=false;controls.forEach(n=>n.disabled=false);}}
 }
 function goLog(item,active){
  if(active.visit_status!=='active'){message('Resume the visit before logging live work.',true);return;}
  if(item.kind!=='cardio'){
   const e=el('liveSetExercise');
   if(e.disabled||el('liveSetReps').value||el('liveSetWeight').value||el('liveSetNote').value){message('Finish or discard the existing set draft before using this shortcut.',true);return;}
   e.value=item.exercise;e.dispatchEvent(new Event('input',{bubbles:true}));e.scrollIntoView({block:'center',behavior:'smooth'});e.focus();
  }else{
   const f=el('manualForm'),e=f.elements.exercise;
   // Never write a planned metric into the actual record form.
   if([...f.querySelectorAll('input,textarea')].some(n=>n.name&&n.name!=='date'&&n.name!=='exercise'&&n.value)){message('Finish or clear your existing manual entry first.',true);return;}
   f.closest('details').open=true;e.value=item.exercise;e.dispatchEvent(new Event('input',{bubbles:true}));
   const attach=el('visitAttach');
   if(attach&&[...attach.options].some(o=>o.value===active.visit_id||o.value==='active')){attach.value=[...attach.options].some(o=>o.value===active.visit_id)?active.visit_id:'active';attach.dispatchEvent(new Event('change',{bubbles:true}));}
   el('manualDate').value=active.date;e.scrollIntoView({block:'center',behavior:'smooth'});e.focus();
  }
  message('Exercise selected. Enter only the actual work completed.');
 }
 function activeView(active){
  const w=node('div',null,'planner-card planner-active');w.append(node('h3',templates[active.template]||'Active workout'),
   paragraph('Active plan · '+active.duration+' min budget · '+active.estimated_minutes+' min estimated · '+active.date));
  if(active.estimated_minutes>active.duration)w.append(paragraph('Added or replaced exercises exceed your original time budget. Skip or adjust as needed.','planner-warning'));
  if(active.visit_status==='finished')w.append(paragraph('Visit ended. Review your recorded results, then finish this plan.','planner-warning'));
  if(active.omitted?.length)w.append(paragraph('Not scheduled: '+active.omitted.map(o=>name(o.exercise)+' ('+o.reason+')').join('; ')));
  for(const item of active.items){
   const card=node('div',null,'planner-exercise');card.append(node('h4',name(item.exercise)),node('strong',targetText(item)));
   if(item.original!==item.exercise)card.append(paragraph('Alternative for '+name(item.original)));
   const actual=item.actual||{entry_ids:[],sets:0,seconds:0};
   card.append(paragraph(item.kind==='cardio'?'Recorded: '+Math.floor(actual.seconds/60)+'m '+Math.round(actual.seconds%60)+'s':'Recorded: '+actual.sets+' sets'));
   if(item.caution)card.append(paragraph(item.explanation,'planner-warning'));
   card.append(guidance(item));
   if(!item.caution&&active.visit_status==='active')card.append(button('Log actual '+(item.kind==='cardio'?'cardio':'set'),()=>goLog(item,active),true));
   const status=select([['pending','Not reviewed'],['done','Completed'],['partial','Partial'],['skipped','Not attempted']],item.status,'Outcome for '+item.exercise);
   const effort=select([['','Not reported'],['easy','Easy'],['appropriate','Appropriate'],['hard','Hard']],item.effort,'Effort for '+item.exercise);
   const reason=select(reasons,item.reason,'Reason for '+item.exercise),note=input('text',item.note,500);
   card.append(grid(field('Outcome',status),field('Effort',effort),field('Reason',reason),field('Optional note',note)),
    button('Save exercise outcome',()=>act({transition:'item',plan_id:active.id,item_id:item.id,status:status.value,effort:effort.value,reason:reason.value,note:note.value})));
   if(item.status==='pending'&&!actual.entry_ids.length&&active.visit_status!=='finished'&&item.alternatives?.length){
    const alternatives=item.alternatives.filter(n=>!active.items.some(i=>i.exercise===n));
    if(alternatives.length){const swap=select(alternatives.map(n=>[n,name(n)]),'','Alternative for '+item.exercise);swap.selectedIndex=0;card.append(row(field('Replace with',swap),button('Replace',()=>act({transition:'replace',plan_id:active.id,item_id:item.id,exercise:swap.value}))));}
   }
   w.append(card);
  }
  if(active.visit_status!=='finished'){
   const available=Object.entries(state.catalog).filter(([n,m])=>!active.items.some(i=>i.exercise===n)&&!state.settings.excluded_equipment.includes(m.equipment)&&(!active.home||['none','resistance band'].includes(m.equipment)));
   if(available.length){const add=select(available.map(([n])=>[n,name(n)]),'','Additional exercise');add.selectedIndex=0;w.append(row(field('Add an exercise',add),button('Add',()=>act({transition:'add',plan_id:active.id,exercise:add.value}))));}
  }
  const decision=select([['','Choose when incomplete'],['carry','Carry unfinished exercises'],['advance','Advance rotation']],state.settings.partial==='ask'?'':state.settings.partial);
  const reason=select(reasons,''),note=input('text','',500);
  w.append(node('h3','Finish plan'),paragraph('Saved actual work stays in your visit. Finishing the plan does not stop the visit timer. Save individual outcomes before finishing.'),
   grid(field('If incomplete',decision),field('Overall reason (optional)',reason),field('Optional note',note)),
   button('Finish plan',()=>{if(window.confirm('Finish this plan using the saved outcomes? Unreviewed logged work is partial.'))act({transition:'finish',plan_id:active.id,partial:decision.value,reason:reason.value,note:note.value});},true));
  return w;
 }
 function queueView(){
  const w=node('div',null,'planner-queue');w.append(node('h3',state.active?'Upcoming rotation':'Next recommended workout'));
  if(!state.active&&!state.can_start){
   w.append(paragraph(state.open_visit?'This visit already has a plan or needs review.':'Start a visit to select a workout.'));
   if(!state.open_visit)w.append(button('Go to visit controls',()=>{el('visitStart').scrollIntoView({block:'center',behavior:'smooth'});el('visitStart').focus();},true));
  }
  for(const [index,card] of state.queue.entries()){
   const c=node('article',null,'planner-card');c.append(node('h4',card.name),paragraph((card.carry.length?'Carry-forward · ':'')+(card.not_before?'Pushed to '+card.not_before+' · ':'')+card.preview.estimated_minutes+' min estimated'));
   const list=node('ul',null,'planner-preview');for(const i of card.preview.items)list.append(node('li',name(i.exercise)+' — '+targetText(i)));
   c.append(list);
   if(card.preview.omitted.length)c.append(paragraph('Not scheduled: '+card.preview.omitted.map(o=>name(o.exercise)+' ('+o.reason+')').join('; ')));
   const why=node('div');for(const i of card.preview.items){why.append(node('h4',name(i.exercise)),guidance(i));}
   c.append(detail('Target explanations & history',why));
   const duration=select(durations,state.settings.duration),intensity=select([['','Use preferences'],...levels],'');
   if(state.can_start)c.append(grid(field('Visit time budget',duration),field('Workout intensity override',intensity)),
    button(index===0?'Start this plan':'Choose this plan now',()=>act({transition:'start',card_id:card.id,visit_id:state.open_visit,duration:Number(duration.value),intensity:intensity.value===''?null:Number(intensity.value)}),true));
   const push=input('date',card.not_before||''),reason=select(reasons,''),note=input('text','',500),actions=node('div');
   actions.append(row(field('Push until',push),button('Push',()=>act({transition:'push',card_id:card.id,date:push.value}))),
    grid(field('Skip reason (optional)',reason),field('Optional note',note)),
    button('Skip and cycle to end',()=>{if(window.confirm('Skip this instance? The template returns to the end of the rotation.'))act({transition:'skip',card_id:card.id,reason:reason.value,note:note.value});}));
   c.append(detail('Push or skip',actions));
   if(index===0&&!state.active)w.append(c);else w.append(detail(card.name+(card.carry.length?' · Carry-forward':'')+(card.not_before?' · '+card.not_before:''),c));
  }
  return w;
 }
 function settingsView(){
  const s=state.settings,w=node('div',null,'planner-settings');
  const duration=select(durations,s.duration),goal=select(choices([1,2,3,4,5,6,7]),s.weekly_goal),intensity=select(levels,s.intensity),
   lookback=select(choices([1,2,3,4,5,6]),s.lookback),partial=select([['ask','Ask each time'],['carry','Carry'],['advance','Advance']],s.partial);
  w.append(grid(field('Preferred visit duration',duration),field('Weekly workout days',goal),field('Preferred intensity',intensity),field('Comparable sessions',lookback),field('Partial workout default',partial)));
  w.append(paragraph('All intensity levels are conservatively bounded. Higher settings do not authorize maximum effort or a forced load increase.'));
  const weekdays=[],equipment=[],overrides=[];
  const daybox=node('div',null,'planner-checkboxes'),eqbox=node('div',null,'planner-checkboxes');
  ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].forEach((day,i)=>{const [l,c]=flag(day,s.excluded_weekdays.includes(i+1));daybox.append(l);weekdays.push([i+1,c]);});
  for(const e of new Set(Object.values(state.catalog).map(m=>m.equipment))){
   if(e==='none')continue;const [l,c]=flag(name(e),s.excluded_equipment.includes(e));eqbox.append(l);equipment.push([e,c]);
  }
  w.append(node('h4','Unavailable weekdays'),daybox,node('h4','Equipment exclusions'),eqbox);
  const dates=node('textarea');dates.rows=3;dates.value=s.excluded_dates.join('\n');dates.placeholder='YYYY-MM-DD (one per line)';
  const restrictions=node('textarea');restrictions.rows=3;restrictions.maxLength=2000;restrictions.value=s.restrictions;
  w.append(field('Temporary unavailable dates',dates),field('Private restrictions / BP notes (optional)',restrictions),paragraph('Notes are for your reference, not automatically interpreted. Follow any clinician restrictions and exclude unsuitable equipment/exercises.'));
  const per=node('div',null,'field-grid');
  for(const n of Object.keys(state.catalog)){const v=select([['','Use global'],...levels],s.exercise_intensity[n]??'');overrides.push([n,v]);per.append(field(name(n),v));}
  w.append(detail('Per-exercise intensity',per),button('Save planner preferences',()=>{
   const exercise_intensity=Object.fromEntries(overrides.filter(([,v])=>v.value!=='').map(([n,v])=>[n,Number(v.value)]));
   act({transition:'settings',settings:{duration:Number(duration.value),weekly_goal:Number(goal.value),intensity:Number(intensity.value),lookback:Number(lookback.value),partial:partial.value,
    excluded_weekdays:weekdays.filter(([,c])=>c.checked).map(([v])=>v),excluded_equipment:equipment.filter(([,c])=>c.checked).map(([v])=>v),
    excluded_dates:dates.value.split(/[\s,]+/).filter(Boolean),exercise_intensity,restrictions:restrictions.value}});
  },true));
  return detail('Planner preferences',w);
 }
 function render(){
  const body=el('plannerBody');body.replaceChildren();if(!state)return;
  body.append(paragraph('General fitness targets, not medical advice. Stop if an exercise causes discomfort; use your actual saved work to guide progress.'));
  if(state.settings.restrictions)body.append(paragraph('Your private restrictions: '+state.settings.restrictions,'planner-warning'));
  if(state.active)body.append(activeView(state.active));
  body.append(queueView());
  const agenda=node('div');agenda.append(paragraph('Projected dates, not appointments. Recovery days, logged visits, exclusions and pushes can reduce the weekly goal. Missed dates never skip the queue.'));
  const dates=node('ul',null,'planner-agenda');
  for(const d of state.agenda)dates.append(node('li',d.date+' · '+d.name));
  if(!state.agenda.length)agenda.append(paragraph('No projected workouts in the next 28 days. Review your availability or pushed date.'));
  else agenda.append(dates);
  body.append(detail('28-day agenda',agenda),settingsView());
  const history=node('div');history.append(paragraph('Showing '+state.history.length+' of '+state.history_count+' saved plans. Targets and outcomes are historical snapshots; current exercise records remain authoritative.'));
  for(const h of state.history){
   const content=node('div');if(h.reason)content.append(paragraph('Reason: '+(reasons.find(([v])=>v===h.reason)?.[1]||h.reason)));if(h.note)content.append(paragraph(h.note));
   for(const i of h.items){const a=i.actual||{};content.append(paragraph(name(i.exercise)+' · '+targetText(i)+' · '+i.status+' · '+(i.kind==='cardio'?Math.floor((a.seconds||0)/60)+' min recorded':(a.sets||0)+' sets recorded')+(i.effort?' · '+i.effort:'')));}
   history.append(detail(h.date+' · '+templates[h.template]+' · '+h.status,content));
  }
  body.append(detail('Plan history',history));
 }
 function fingerprint(p){return JSON.stringify([p.revision,p.open_visit,p.can_start,p.active,p.agenda,p.queue.map(q=>[q.id,q.preview.items.map(i=>[i.exercise,i.target,i.explanation])])]);}
 function load(data){
  if(!el('plannerPanel'))return;
  const changed=scope!==data.account_scope;scope=data.account_scope||null;
  if(changed){state=null;dirty=false;queued=null;signature='';busy=false;message('');el('plannerBody').replaceChildren();}
  el('plannerPanel').hidden=!data.planner&&!data.planner_error;
  if(!data.planner){state=null;el('plannerBody').replaceChildren();if(data.planner_error)message(data.planner_error,true);return;}
  const sig=fingerprint(data.planner);
  if(sig===signature)return;
  if(!changed&&dirty){queued=data.planner;message('Planner or recorded work changed. Refresh planner to discard unsaved fields and review the latest data.');return;}
  state=data.planner;signature=sig;dirty=false;queued=null;render();
 }
 function init(send,reload){
  if(!el('plannerPanel'))return;post=send;refresh=reload;
  el('plannerBody').addEventListener('input',()=>{dirty=true;});
  el('plannerReload').addEventListener('click',async()=>{
   if(busy)return;
   if(dirty&&!window.confirm('Discard unsaved planner fields and refresh?'))return;
   dirty=false;signature='';if(queued){state=queued;queued=null;render();}
   message('Refreshing…');const ok=await refresh();message(ok?'Planner refreshed.':'Unable to refresh planner.',!ok);
  });
 }
 return {init,load};
})();
