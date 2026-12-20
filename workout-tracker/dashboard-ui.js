/* File Name: dashboard-ui.js
Author: Jason Lamb (with help from ChatGPT)
Description: Account-scoped layout controls, weekly recap and body measurement log.
Revision: 1.0.0 | Created 2026-12-18 | Modified 2026-12-18 */
'use strict';
const WorkoutDashboardUI=(()=>{
 const el=id=>document.getElementById(id),A=WorkoutDashboardAnalytics;
 const cards={planner:['plannerPanel','Workout planner'],recap:['recapPanel','Weekly recap'],stats:['workoutTotals','Workout totals'],
  attendance:['attendancePanel','Attendance'],membership:['membershipPanel','Membership value'],measurements:['measurementPanel','Body measurements'],progress:['progressPanel','Exercise history and trends']};
 let state=null,scope=null,post=null,refresh=null,busy=false,dirty=false,layout=[],editId=null,range=90,today='',data=null;
 const node=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
 const p=(text,cls='footnote')=>node('p',text,cls);
 const num=v=>v==null?'—':Number(v.toFixed(2)).toLocaleString();
 const btn=(text,fn,primary=false)=>{const x=node('button',text,primary?'primary':'secondary-action');x.type='button';x.disabled=busy;x.addEventListener('click',fn);return x;};
 const input=(type,value='')=>{const n=node('input');n.type=type;n.value=value??'';return n;};
 const select=(options,val)=>{const n=node('select');for(const [v,l] of options){const o=node('option',l);o.value=v;n.append(o);}n.value=String(val);return n;};
 function field(label,n){const l=node('label',null,'field');n.setAttribute('aria-label',label);l.append(node('span',label),n);return l;}
 function grid(...fields){const n=node('div',null,'field-grid');n.append(...fields);return n;}
 function detail(label,content){const d=node('details');d.append(node('summary',label),content);return d;}
 function message(text,error=false){const n=el('dashboardMessage');n.textContent=text;n.classList.toggle('error',error);const m=el('measurementStatus');if(m){m.textContent=text;m.classList.toggle('error',error);}}
 function apply(){
  const wrapper=el('dashboardCards');if(!wrapper||!state)return;
  for(const c of state.layout){
   const card=el(cards[c.id][0]);if(!card)continue;
   wrapper.append(card);const activePlan=c.id==='planner'&&data?.planner?.active;
   card.classList.toggle('dashboard-card-hidden',!c.visible&&!activePlan);
  }
  wrapper.hidden=false;
 }
 function renderLayout(){
  const ui=el('layoutBody');ui.replaceChildren();
  const units=select([['us','US customary (lb, mi)'],['metric','Metric (kg, km)']],state.units);
  for(const [index,c] of layout.entries()){
   const r=node('div',null,'dashboard-layout-row'),l=node('label',null,'membership-home'),check=input('checkbox');check.checked=c.visible;check.setAttribute('aria-label','Show '+cards[c.id][1]);
   l.append(check,document.createTextNode(' '+cards[c.id][1]));check.addEventListener('change',()=>{c.visible=check.checked;dirty=true;});
   const move=(step)=>{const old=layout.splice(index,1)[0];layout.splice(index+step,0,old);dirty=true;const value=units.value;renderLayout();el('dashboardUnits').value=value;};
   const up=btn('↑',()=>move(-1)),down=btn('↓',()=>move(1));up.disabled=index===0;down.disabled=index===layout.length-1;
   up.setAttribute('aria-label','Move '+cards[c.id][1]+' up');down.setAttribute('aria-label','Move '+cards[c.id][1]+' down');r.append(l,up,down);ui.append(r);
  }
  units.id='dashboardUnits';
  ui.append(field('Dashboard display units',units),p('Changes exercise inputs, charts, planner targets, recap and body measurement display. Custom measurements retain their named units. An active plan and visit/quick entry remain accessible.'),
   btn('Save layout and units',()=>act({transition:'layout',layout,units:units.value}),true),
   btn('Reset default layout',()=>{layout=Object.keys(cards).map(id=>({id,visible:true}));dirty=true;renderLayout();}));
 }
 async function act(i){
  if(!state||busy||!scope)return;
  busy=true;const account=scope,revision=state.revision,messageBefore='Saving…';message(messageBefore);
  const controls=[...document.querySelectorAll('#dashboardControls button,#dashboardControls input,#dashboardControls select,#measurementPanel button,#measurementPanel input,#measurementPanel select')].filter(n=>!n.disabled);
  controls.forEach(n=>n.disabled=true);
  try{
   await post({...i,revision},account);
   if(scope!==account)return;dirty=false;editId=null;busy=false;state=null;
   const ok=await refresh();if(scope===account)message(ok?'Dashboard saved.':'Saved. Refresh to verify the latest values.');
  }catch(e){if(scope===account)message(e.message,true);}
  finally{if(account===scope){busy=false;controls.forEach(n=>n.disabled=false);}}
 }
 function formatRecord(r){
  const metric=state.units==='metric';
  let value=r.value,unit=r.unit,label=r.label;
  if(metric){
   if(unit==='lb'){value*=0.45359237;unit='kg';}
   if(unit==='mi'){value*=1.609344;unit='km';}
   if(unit==='mph'){value*=1.609344;unit='km/h';}
   if(unit==='reps'&&label.endsWith(' lb'))label=label.replace(/([\d.]+) lb$/,(_,v)=>num(Number(v)*0.45359237)+' kg');
  }
  return r.exercise+' · '+label+': '+num(value)+' '+unit;
 }
 function renderRecap(){
  const ui=el('recapBody');if(!ui||!state||typeof WorkoutMembership==='undefined')return;
  const model=A.summary(data.entries||[],data.visits||[],data.membership||null,today,{...WorkoutMembership,totalMinutes:WorkoutTrends.totalMinutes,stats:WorkoutAdvanced.stats});
  ui.replaceChildren(p(model.currentStart+' – '+today+' compared with '+model.priorStart+' – '+model.priorEnd));
  const g=node('div',null,'attendance-grid');
  for(const [key,label] of [['days','Workout days'],['gym','Gym visits'],['home','Home visits'],['minutes','Recorded minutes']]){
   const card=node('article',null,'attendance-card'),v=model.current[key],previous=model.prior[key];
   card.append(node('div',label,'attendance-card-label'),node('strong',num(v),'attendance-percent'),p('Prior 7 days: '+num(previous)+' · '+(v-previous>0?'+':'')+num(v-previous)));g.append(card);
  }
  ui.append(g);
  if(model.membership!==null)ui.append(p('Lifetime cost per gym visit: $'+(model.membership/100).toFixed(2)+(model.previousMembership===null?'':' · Previous week $'+(model.previousMembership/100).toFixed(2))));
  const achievements=node('ul',null,'dashboard-wins');
  for(const win of model.achievements)achievements.append(node('li',win));
  if(model.achievements.length)ui.append(node('h3','Small wins'),achievements);
  else ui.append(p('New achievements will appear as you build your workout history.'));
  if(model.records.length){
   const list=node('ul',null,'planner-prior');
   for(const r of model.records.slice(0,60))list.append(node('li',formatRecord(r)+' · '+r.date));
   ui.append(detail('Comparable exercise records',list));
  }
 }
 function chart(parent,rows,key,label,unit){
  const points=rows.filter(r=>r[key]!=null);if(!points.length)return;
  const latest=points[points.length-1][key],first=points[0][key],delta=latest-first;
  const div=node('div',null,'measurement-chart');div.append(node('h3',label),node('strong',num(latest)+' '+unit),
   p(points.length>1?'Change in selection: '+(delta>0?'+':'')+num(delta)+' '+unit:'One recorded measurement'));
  const canvas=node('canvas');canvas.width=610;canvas.height=180;canvas.setAttribute('role','img');canvas.setAttribute('aria-label',label+' trend: '+points.length+' recorded measurements. Exact data in the history below.');
  div.append(canvas);parent.append(div);
  const draw=()=>{
   const ctx=canvas.getContext('2d');if(!ctx)return;
   const w=canvas.width,h=canvas.height,left=64,top=16,bottom=h-30,right=w-16;
   const min=Math.min(...points.map(v=>v[key])),max=Math.max(...points.map(v=>v[key])),pad=Math.max((max-min)*0.12,0.1);
   const lo=min-pad,hi=max+pad;
   const times=points.map(p=>Date.parse(p.date+'T00:00:00Z')),span=times.at(-1)-times[0];
   const x=i=>span===0?(left+right)/2:left+(right-left)*(times[i]-times[0])/span,y=v=>bottom-(bottom-top)*(v-lo)/(hi-lo);
   ctx.clearRect(0,0,w,h);ctx.font='12px system-ui';ctx.fillStyle='#c5d4df';ctx.strokeStyle='#446071';ctx.lineWidth=1;
   for(let i=0;i<=2;i++){const yy=top+(bottom-top)*i/2;ctx.beginPath();ctx.moveTo(left,yy);ctx.lineTo(right,yy);ctx.stroke();ctx.fillText(num(hi-(hi-lo)*i/2),5,yy+4);}
   ctx.strokeStyle='#6ed6bd';ctx.lineWidth=3;ctx.beginPath();points.forEach((v,i)=>i?ctx.lineTo(x(i),y(v[key])):ctx.moveTo(x(i),y(v[key])));ctx.stroke();
   ctx.fillStyle='#a0eee0';points.forEach((v,i)=>{ctx.beginPath();ctx.arc(x(i),y(v[key]),3,0,Math.PI*2);ctx.fill();});
   ctx.fillStyle='#c5d4df';ctx.fillText(points[0].date,left,h-8);if(points.length>1){ctx.textAlign='right';ctx.fillText(points[points.length-1].date,right,h-8);}
  };draw();
 }
 function renderMeasurements(){
  const ui=el('measurementBody');ui.replaceChildren();
  const profile=state.profile,age=A.age(profile.birth_date,today);
  const dob=input('date',profile.birth_date),height=input('number',profile.height?.value),heightUnit=select([['in','inches'],['cm','cm']],profile.height?.unit||(state.units==='metric'?'cm':'in'));
  height.min='0';height.step='any';
  const profileForm=node('div');profileForm.append(p(age===null?'Date of birth is optional. BMI only appears for adult measurements with a known birth date and height.':'Age: '+age+' · Height and birth date are optional private profile values.'),
   grid(field('Date of birth',dob),field('Height',height),field('Height unit',heightUnit)),
   btn('Save profile',()=>act({transition:'profile',profile:{birth_date:dob.value||null,height:height.value===''?null:{value:Number(height.value),unit:heightUnit.value}}}),true));
  ui.append(detail('Private profile',profileForm));
  const m=state.measurements.find(m=>m.id===editId),form=node('div',null,'measurement-form');
  const date=input('date',m?.date||today),weight=input('number',m?.weight?.value),unit=select([['lb','lb'],['kg','kg']],m?.weight?.unit||(state.units==='metric'?'kg':'lb')),
   fat=input('number',m?.body_fat_percent),muscle=input('number',m?.muscle_percent),water=input('number',m?.water_percent);
  for(const n of [weight,fat,muscle,water]){n.min='0';n.step='any';n.inputMode='decimal';}
  for(const n of [fat,muscle,water])n.max='100';
  form.append(node('h3',m?'Edit measurement':'Add measurement'),grid(field('Date',date),field('Body weight',weight),field('Weight unit',unit),
   field('Body fat estimate (%)',fat),field('Muscle estimate (%)',muscle),field('Body water estimate (%)',water)),
   p('Scale percentages are estimates. Weight and BMI are displayed neutrally, not as goals or diagnoses.'),
   btn(m?'Save measurement correction':'Save measurement',()=>act({transition:m?'edit_measurement':'add_measurement',id:m?.id,
    measurement:{date:date.value,weight:weight.value===''?null:{value:Number(weight.value),unit:unit.value},
     body_fat_percent:fat.value===''?null:Number(fat.value),muscle_percent:muscle.value===''?null:Number(muscle.value),water_percent:water.value===''?null:Number(water.value)}}),true));
  if(m)form.append(btn('Cancel edit',()=>{editId=null;dirty=false;renderMeasurements();}));
  ui.append(form);
  const filter=select([['30','30 days'],['90','90 days'],['183','6 months'],['365','1 year'],['0','All time']],range);
  filter.addEventListener('input',e=>e.stopPropagation());
  filter.addEventListener('change',()=>{if(dirty&&!window.confirm('Discard unsaved measurement fields?')){filter.value=String(range);return;}range=Number(filter.value);dirty=false;renderMeasurements();});
  ui.append(field('Trend range',filter));
  const rows=A.measurements(state,today,range);
  chart(ui,rows,'displayWeight','Body weight',state.units==='metric'?'kg':'lb');chart(ui,rows,'bmi','Calculated adult BMI (unitless)','');
  if(rows.some(r=>r.bmi!==null))ui.append(p('BMI uses the current recorded height and age at the measurement date; it is a screening calculation, not a diagnosis.'));
  const history=node('div');
  for(const r of rows.slice().reverse()){
   const item=node('div',null,'dashboard-measurement-row');
   item.append(node('strong',r.date),p((r.displayWeight===null?'No weight':num(r.displayWeight)+' '+(state.units==='metric'?'kg':'lb'))+(r.bmi!==null?' · BMI '+num(r.bmi):'')+
     (r.body_fat_percent!==null?' · Body fat estimate '+num(r.body_fat_percent)+'%':'')+(r.muscle_percent!==null?' · Muscle estimate '+num(r.muscle_percent)+'%':'')+(r.water_percent!==null?' · Water estimate '+num(r.water_percent)+'%':'')),
     p(r.weight?'Original weight: '+r.weight.value+' '+r.weight.unit:'') ,btn('Edit',()=>{if(dirty&&!window.confirm('Discard unsaved fields?'))return;editId=r.id;dirty=false;renderMeasurements();}),
     btn('Delete',()=>{if(window.confirm('Move this measurement to recoverable deleted history?'))act({transition:'delete_measurement',id:r.id});}));
   if(r.history.length)item.append(p(r.history.length+' audited change'+(r.history.length===1?'':'s')));
   history.append(item);
  }
  if(!rows.length)history.append(p('No measurements in this date range.'));
  ui.append(detail('Measurement history',history));
  const deleted=state.measurements.filter(m=>m.deleted_at);
  if(deleted.length){const d=node('div');for(const r of deleted)d.append(p(r.date+' · deleted'),btn('Restore '+r.date,()=>act({transition:'restore_measurement',id:r.id})));ui.append(detail('Recoverable deleted measurements',d));}
 }
 function init(send,reload){
  if(!el('dashboardControls'))return;
  post=send;refresh=reload;
  for(const id of ['dashboardControls','measurementBody'])el(id).addEventListener('input',()=>{dirty=true;});
  el('dashboardRefresh').addEventListener('click',async()=>{if(busy)return;if(dirty&&!window.confirm('Discard unsaved dashboard fields?'))return;dirty=false;editId=null;state=null;await refresh();});
 }
 function load(response,day){
  if(!el('dashboardControls'))return;
  const changed=scope!==response.account_scope,old=state;scope=response.account_scope||null;today=day;data=response;
  if(changed){dirty=false;editId=null;range=90;state=null;message('');for(const [id] of Object.values(cards))el(id)?.classList.remove('dashboard-card-hidden');}
  if(!response.dashboard){
   el('dashboardControls').hidden=!response.dashboard_error;
   if(response.dashboard_error)message(response.dashboard_error,true);
   el('layoutBody').replaceChildren();el('measurementBody').replaceChildren();el('recapBody').replaceChildren();
   el('measurementPanel').classList.add('dashboard-card-hidden');el('recapPanel').classList.add('dashboard-card-hidden');state=null;
   return;
  }
  el('dashboardControls').hidden=false;
  if(!changed&&dirty&&old&&old.revision!==response.dashboard.revision){message('Dashboard changed elsewhere. Refresh to review the latest settings.',true);return;}
  state=response.dashboard;apply();renderRecap();
  if(!dirty||changed||!old){layout=state.layout.map(c=>({...c}));renderLayout();renderMeasurements();}
  if(typeof requestAnimationFrame==='function')requestAnimationFrame(()=>window.dispatchEvent(new Event('resize')));
 }
 return {init,load};
})();
