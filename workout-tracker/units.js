/* File Name: units.js
Author: Jason Lamb (with help from ChatGPT)
Description: US/metric presentation, exact canonical values and source-unit capture.
Revision: 1.1.0 | Created 2026-12-18 | Modified 2026-12-31 */
'use strict';
const WorkoutUnits=(()=>{
 const map={
  distance_miles:['mi','km',1.609344,'Distance'],
  speed_mph:['mph','km/h',1.609344,'Speed'],
  weight_lb:['lb','kg',0.45359237,'Weight'],
  max_weight_lb:['lb','kg',0.45359237,'Heaviest set'],
  total_volume_lb:['lb','kg',0.45359237,'Total volume']
 };
 let mode='us';const bound=new WeakMap();
 const supported=key=>Object.prototype.hasOwnProperty.call(map,key);
 const rowing=exercise=>/^(?:row|rowing|rowed|row(?:ing)?[ -]machine|rower)$/i.test(String(exercise||'').trim());
 const unit=(key,exercise)=>rowing(exercise)&&key==='distance_miles'?'m':rowing(exercise)&&key==='speed_mph'?'m/min':supported(key)?map[key][mode==='metric'?1:0]:'';
 const factor=(key,u)=>key==='distance_miles'&&u==='m'?1609.344:key==='speed_mph'&&u==='m/min'?1609.344/60:supported(key)&&u===map[key][1]?map[key][2]:1;
 const value=(key,n,exercise)=>n==null||n===''?null:Number(n)*factor(key,unit(key,exercise));
 const canonical=(key,n,u=unit(key))=>n==null||n===''?null:Number(n)/factor(key,u);
 const numberText=n=>Number.isFinite(n)?String(Number(n.toFixed(8))):'';
 const format=(key,n,exercise)=>{const v=value(key,n,exercise);return v===null?'':(supported(key)?String(Number(v.toFixed(3))):String(v))+(unit(key,exercise)?' '+unit(key,exercise):'');};
 const label=(key,fallback,exercise)=>supported(key)?map[key][3]+' ('+unit(key,exercise)+')':fallback;
 function drawInput(input,state){
  const raw=state.source?.unit===unit(state.key,state.exercise)?state.source.value:value(state.key,state.canonical,state.exercise);
  input.value=raw===null||raw===undefined?'':numberText(Number(raw));
  state.display=input.value;state.unit=unit(state.key,state.exercise);
  if(state.caption)state.caption.textContent=label(state.key,state.label,state.exercise);
  if(state.max!=null)input.max=numberText(value(state.key,state.max,state.exercise));
  input.step='any';
 }
 function bind(input,key,caption,canonicalValue=null,source=null,max=null){
  if(!input||!supported(key))return;
  const state={key,caption,label:caption?.textContent,canonical:canonicalValue==null||canonicalValue===''?null:Number(canonicalValue),source:source||null,max};
  if(!bound.has(input)&&typeof input.addEventListener==='function')input.addEventListener('input',()=>{
   const current=bound.get(input);if(current&&current.invalid!==undefined){delete current.invalid;input.title='';input.setCustomValidity?.('');}
  });
  bound.set(input,state);input.dataset.workoutUnit=key;input.setCustomValidity?.('');drawInput(input,state);
 }
 function read(input){
  const s=bound.get(input);
  if(!s)return {value:input.value,source:null};
  if(input.validity?.badInput)throw Error('Enter a valid '+map[s.key][3].toLowerCase()+'.');
  if(input.value===s.display&&!s.invalid)return {value:s.canonical,source:s.source};
  if(s.invalid!==undefined&&(input.value===s.invalid||input.value===''))throw Error('Correct the invalid value in '+s.unit+'.');
  if(input.value==='')return {value:null,source:null};
  const n=Number(input.value);
  if(!Number.isFinite(n)||n<0)throw Error('Enter a valid '+map[s.key][3].toLowerCase()+'.');
  const v=canonical(s.key,n,s.unit);
  if(s.max!=null&&v>s.max)throw Error('Check the allowed '+map[s.key][3].toLowerCase()+'.');
  return {value:v,source:{value:n,unit:s.unit}};
 }
 function setExercise(input,exercise){const s=bound.get(input);if(!s||s.exercise===exercise)return;try{const r=read(input);s.canonical=r.value;s.source=r.source;}catch(_){return;}s.exercise=exercise;drawInput(input,s);}
 function setMode(next,root=typeof document!=='undefined'?document:null){
  next=next==='metric'?'metric':'us';
  if(mode===next)return;
  const elements=[...(root?.querySelectorAll?.('[data-workout-unit]')||[])];
  // Sample bound controls using their old units before changing the preference.
  for(const input of elements){
   const s=bound.get(input);if(!s)continue;
   try{const r=read(input);s.canonical=r.value;s.source=r.source;delete s.invalid;input.title='';}
   catch(_){s.invalid=input.value||'invalid';}
  }
  mode=next;
  for(const input of elements){
   const s=bound.get(input);if(!s)continue;drawInput(input,s);
   if(s.invalid!==undefined){input.value=s.invalid;input.title='Correct this value in '+s.unit+' before saving.';input.setCustomValidity?.(input.title);}
   if(typeof input.dispatchEvent==='function'&&typeof Event==='function')input.dispatchEvent(new Event('workout-units-changed',{bubbles:true}));
  }
 }
 function collect(container,selector,row){
  const source={};
  for(const input of container.querySelectorAll(selector)){
   const key=input.dataset.field||input.name;
   if(!supported(key)||!bound.has(input))continue;
   const r=read(input);row[key]=r.value;
   if(r.source)source[key]=r.source;
  }
  if(Object.keys(source).length)row.source_units=source;
  else delete row.source_units;
  return row;
 }
 return {supported,unit,value,canonical,format,label,bind,read,setMode,setExercise,rowing,collect,mode:()=>mode};
})();
if(typeof module==='object'&&module.exports)module.exports=WorkoutUnits;
