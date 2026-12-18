/* File Name: membership.js
Author: Jason Lamb (with help from ChatGPT)
Description: Pure visit grouping and payment-defined membership calculations.
Revision: 1.1.0 | Created/modified 2026-12-17 */
'use strict';
const WorkoutMembership = (() => {
 function validDate(date) {
  if(typeof date!=='string'||!/^20\d{2}-\d{2}-\d{2}$/.test(date))return false;
  const d=new Date(date+'T00:00:00Z');
  return !Number.isNaN(+d)&&d.toISOString().slice(0,10)===date;
 }
 function monthAfter(month) {
  const [y,m]=month.split('-').map(Number);
  return new Date(Date.UTC(y,m,1)).toISOString().slice(0,7);
 }
 function scheduledDate(month,day) {
  const [y,m]=month.split('-').map(Number);
  const last=new Date(Date.UTC(y,m,0)).getUTCDate();
  return month+'-'+String(Math.min(last,day)).padStart(2,'0');
 }
 function visits(records, grouping='session', today='2099-12-31', tracked=[]) {
  const unique=new Map(),anchored=new Set();
  for(const v of tracked||[]){
   if(!v||!v.id||!validDate(v.date))continue;
   anchored.add(v.id);
   if(v.date>today)continue;
   const key=v.date+'|visit:'+v.id;
   unique.set(key,{date:v.date,key,home:v.home_workout===true});
  }
  for(const row of records||[]){
   if(!row||row.deleted_at||anchored.has(row.visit_id)||!validDate(row.date)||row.date>today)continue;
   // Scope by date to avoid combining legacy multi-date batches.
   const id=row.visit_id?'visit:'+row.visit_id:
    grouping==='date'||!row.session_id?'legacy:date':'legacy:'+row.session_id;
   const key=row.date+'|'+id;
   if(!unique.has(key))unique.set(key,{date:row.date,key,home:row.home_workout===true});
   // Fail conservative if older inconsistent data mixes home/gym in one visit.
   else if(row.home_workout===true)unique.get(key).home=true;
  }
  return [...unique.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.key.localeCompare(b.key));
 }
 function calculate(config,records,today,tracked=[]) {
  if(!config||!validDate(today))return null;
  const byMonth=new Map((config.corrections||[]).map(c=>[c.month,c]));
  const charges=[{month:config.start_date.slice(0,7),date:config.start_date,cents:config.initial_cents,confirmed:true}];
  // Include the next future boundary to label the current cycle accurately.
  const horizon=monthAfter(monthAfter(today.slice(0,7)));
  for(let month=config.first_month;month<=horizon&&month<='2099-12';month=monthAfter(month)){
   const c=byMonth.get(month);
   const date=c?c.date:scheduledDate(month,config.billing_day);
   if(config.end_date&&date>=config.end_date)break;
   charges.push({month,date,cents:c?c.cents:config.monthly_cents,confirmed:!!c&&c.confirmed!==false});
  }
  const gym=visits(records,config.legacy_grouping,today,tracked).filter(v=>!v.home&&v.date>=config.start_date&&(!config.end_date||v.date<config.end_date));
  let total=0,count=0;
  const cycles=[];
  for(let i=0;i<charges.length;i++){
   const charge=charges[i];
   if(charge.date>today)break;
   let end=charges[i+1]?.date||config.end_date||null;
   if(config.end_date&&(!end||config.end_date<end))end=config.end_date;
   const n=gym.filter(v=>v.date>=charge.date&&(!end||v.date<end)).length;
   total+=charge.cents;count+=n;
   cycles.push({...charge,end,visits:n,perVisit:n?charge.cents/n:null,
    lifetimePerVisit:count?total/count:null,open:!end||today<end});
  }
  const current=cycles.find(c=>c.open)||null;
  const active=today>=config.start_date&&(!config.end_date||today<config.end_date);
  return {cycles,totalCents:total,totalVisits:count,lifetimePerVisit:count?total/count:null,
   current,nextLifetime:active?total/(count+1):null,
   nextCurrent:current?current.cents/(current.visits+1):null};
 }
 return {validDate,visits,calculate,scheduledDate};
})();
if(typeof module==='object'&&module.exports)module.exports=WorkoutMembership;

