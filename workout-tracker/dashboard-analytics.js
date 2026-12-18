/* File Name: dashboard-analytics.js
Author: Jason Lamb (with help from ChatGPT)
Description: Pure neutral measurement conversion, weekly comparison and comparable performance records.
Revision: 1.0.0 | Created 2026-12-18 | Modified 2026-12-18 */
'use strict';
const WorkoutDashboardAnalytics=(()=>{
 const valid=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
 const shift=(day,n)=>{const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
 const age=(dob,day)=>{
  if(!dob||dob>day)return null;
  let years=Number(day.slice(0,4))-Number(dob.slice(0,4));if(day.slice(5)<dob.slice(5))years--;return years;
 };
 const kg=m=>m?.unit==='kg'?m.value:m?.unit==='lb'?m.value*0.45359237:null;
 const cm=m=>m?.unit==='cm'?m.value:m?.unit==='in'?m.value*2.54:null;
 const weight=(m,units)=>{const v=kg(m);return v===null?null:units==='metric'?v:v/0.45359237;};
 const bmi=(m,profile)=>{
  const height=cm(profile.height),mass=kg(m.weight),years=age(profile.birth_date,m.date);
  return years!==null&&years>=18&&height>0&&mass>0?mass/(height/100)**2:null;
 };
 function measurements(state,today,range){
  const profile=state.profile,units=state.units;
  const rows=state.measurements.filter(m=>!m.deleted_at&&m.date<=today&&(!range||m.date>=shift(today,1-range)))
    .slice().sort((a,b)=>a.date.localeCompare(b.date)||a.created_at.localeCompare(b.created_at)||a.id.localeCompare(b.id))
    .map(m=>({...m,displayWeight:weight(m.weight,units),bmi:bmi(m,profile)}));
  return rows;
 }
 function summary(records,visits,membership,today,helpers){
  const rows=records.filter(r=>r&&!r.deleted_at&&!r.deleted&&helpers.validDate(r.date)&&r.date<=today);
  const priorEnd=shift(today,-7),currentStart=shift(today,-6),priorStart=shift(today,-13);
  const grouped=helpers.visits(rows,membership?.legacy_grouping||'session',today,visits.filter(v=>v.status==='finished'));
  const scope=(start,end)=>{
   const subset=rows.filter(r=>r.date>=start&&r.date<=end),days=new Set(subset.map(r=>r.date));
   const trips=grouped.filter(v=>v.date>=start&&v.date<=end);
   for(const v of trips)days.add(v.date);
   return {days:days.size,gym:trips.filter(v=>!v.home).length,home:trips.filter(v=>v.home).length,entries:subset.length,
    minutes:subset.reduce((sum,e)=>sum+Math.max(0,helpers.totalMinutes(e)||0),0)};
  };
  const current=scope(currentStart,today),prior=scope(priorStart,priorEnd);
  const values=new Map(),newRecords=new Map();
  const collect=(r)=>{
   const exercise=String(r.exercise||'').trim().toLowerCase();if(!exercise)return [];
   const raw=helpers.stats(r),sets=Array.isArray(r.sets_detail)&&r.sets_detail.length?r.sets_detail:null;
   const reps=sets?Math.max(...sets.map(s=>valid(Number(s.reps))?Number(s.reps):0)):r.reps==null?null:Number(r.reps);
   const load=sets?raw.max_weight_lb:r.weight_lb==null?null:Number(r.weight_lb);
   const entries=[['Duration',helpers.totalMinutes(r),'min'],['Distance',r.distance_miles==null?null:Number(r.distance_miles),'mi'],
     ['Speed',r.speed_mph==null?null:Number(r.speed_mph),'mph'],['Heaviest set',load,'lb']];
   // Rep records compare only at the same recorded weight. Variable-weight sets
   // use the heaviest exact-rep pair rather than a blended misleading record.
   const bodyweight=/^(chair squat|wall push up|glute bridge|push up|pushup|pull up|pullup|bodyweight squat)$/.test(exercise);
   if(sets){for(const s of sets){if(s.reps==null||(!bodyweight&&s.weight_lb==null))continue;const load=s.weight_lb==null?'bodyweight':String(s.weight_lb);entries.push(['Reps at '+load+(load==='bodyweight'?'':' lb'),Number(s.reps),'reps']);}}
   else if(load!==null||bodyweight)entries.push(['Reps at '+(load===null?'bodyweight':load+' lb'),reps,'reps']);
   return entries.filter(([,v])=>valid(v)&&v>0).map(([label,v,unit])=>({exercise,label,value:v,unit,date:r.date}));
  };
  for(const r of rows.slice().sort((a,b)=>a.date.localeCompare(b.date))){
   for(const rec of collect(r)){
    const key=rec.exercise+'|'+rec.label,old=values.get(key);
    if(!old||rec.value>old.value){if(old&&rec.date>=currentStart&&rec.value>old.value)newRecords.set(key,{...rec,previous:old.value});values.set(key,rec);}
   }
  }
  const wins=[...newRecords.values()],achievements=[];
  if(current.days>=3)achievements.push('3 workout days in the last 7 days');
  if(current.days>prior.days)achievements.push('More workout days than the preceding week');
  if(current.minutes>prior.minutes&&prior.minutes>0)achievements.push('More recorded workout minutes than the preceding week');
  if(wins.length)achievements.push(wins.length+' new personal record'+(wins.length===1?'':'s')+' in the last 7 days');
  const value=helpers.calculate(membership,rows,today,visits);
  const previousValue=helpers.calculate(membership,rows,priorEnd,visits);
  if(value?.lifetimePerVisit!=null&&previousValue?.lifetimePerVisit!=null&&value.lifetimePerVisit<previousValue.lifetimePerVisit)
   achievements.push('Lifetime membership cost per gym visit decreased');
  return {current,prior,currentStart,priorStart,priorEnd,today,achievements,records:[...values.values()].sort((a,b)=>b.date.localeCompare(a.date)),wins,
   membership:value?.lifetimePerVisit??null,previousMembership:previousValue?.lifetimePerVisit??null};
 }
 return {shift,age,kg,cm,weight,bmi,measurements,summary};
})();
if(typeof module==='object'&&module.exports)module.exports=WorkoutDashboardAnalytics;
