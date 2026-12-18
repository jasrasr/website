/* File Name: offline-context.js
Author: Jason Lamb (with help from ChatGPT)
Description: Minimal opt-in, browser-local offline visit context, scoped to the last authenticated account.
Revision: 1.0.0 | Created/modified 2026-12-18 */
'use strict';
const WorkoutOfflineContext=(()=>{
 const key='jasr-workout-offline-v1:'+ (typeof location!=='undefined'?new URL('./',location.href).pathname:'/workout-tracker/');
 const validScope=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
 const validVisit=v=>v&&typeof v.id==='string'&&/^[a-f0-9]{24}$/.test(v.id)&&/^\d{4}-\d{2}-\d{2}$/.test(v.date)&&['active','paused'].includes(v.status);
 const storage=()=>localStorage;
 function read(){
  try{
   const state=JSON.parse(storage().getItem(key)||'null');
   if(!state||!validScope(state.scope)||!Number.isFinite(state.expires)||state.expires<Date.now()){revoke();return null;}
   return state;
  }catch(_){return null;}
 }
 function revoke(){try{storage().removeItem(key);}catch(_){}}
 function write(scope,visit,units){
  if(!validScope(scope))throw Error('Sign in to enable offline logging.');
  // Only random account/visit identifiers and minimum visit state; never
  // names, history, profile, photos, session cookies, CSRF or credentials.
  const state={scope,visit:validVisit(visit)?{id:visit.id,date:visit.date,status:visit.status}:null,units:units==='metric'?'metric':'us',expires:Date.now()+24*60*60*1000};
  storage().setItem(key,JSON.stringify(state));return state;
 }
 function sync(data){
  const old=read();
  if(!old)return null;
  if(old.scope!==data.account_scope){revoke();return null;}
  const visit=(data.visits||[]).find(v=>validVisit(v))||null;
  try{return write(old.scope,visit,data.dashboard?.units);}catch(_){revoke();return null;}
 }
 return {read,revoke,write,sync,key};
})();
if(typeof module==='object'&&module.exports)module.exports=WorkoutOfflineContext;
