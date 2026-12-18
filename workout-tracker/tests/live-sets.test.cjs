/* File Name: live-sets.test.cjs
Author: Jason Lamb (with help from ChatGPT)
Description: Synthetic request validation and visit-scoped summaries.
Revision: 1.0.0 | Created/modified 2026-12-18 */
'use strict';
const assert=require('node:assert/strict');
const live=require('../live-sets.js');
const id='a'.repeat(24),op='b'.repeat(32);
const request=live.request(id,op,' Bench Press ','10','75.5',' warm up ','10:01','-05:00');
assert.deepEqual(request,{visit_id:id,operation_id:op,exercise:'bench press',time_local:'10:01',utc_offset:'-05:00',set:{reps:10,weight_lb:75.5,note:'warm up'}});
assert.equal(live.request(id,op,'push-ups','12','','','10:02','-05:00').set.weight_lb,null);
for(const reps of ['','0','1.5','1001'])assert.throws(()=>live.request(id,op,'press',reps,'5','','10:01','-05:00'));
for(const weight of ['-1','10001','no'])assert.throws(()=>live.request(id,op,'press','1',weight,'','10:01','-05:00'));
assert.deepEqual(live.summaries([{visit_id:id,exercise:'press',live_strength:true,sets_detail:[{},{}]},{visit_id:'other',exercise:'row',live_strength:true,sets_detail:[{}]},{visit_id:id,exercise:'deadlift'}],id),[{exercise:'press',sets:2}]);
console.log('Passed live set request validation and visit-scoped summaries.');

// DOM-backed controller test: lost response, exact retry, no second set or
// auto-rest until acknowledgement, and no new request when a visit is closed.
(async()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const values={liveSetExercise:'bench press',liveSetReps:'10',liveSetWeight:'75',liveSetNote:'hello'};
 const elements=new Map();
 const el=id=>{
  if(!elements.has(id))elements.set(id,{value:values[id]||'',checked:id==='liveSetAutoRest',hidden:false,disabled:false,
   textContent:'',children:[],events:{},addEventListener(name,fn){this.events[name]=fn;},
   replaceChildren(){this.children=[];},append(node){this.children.push(node);}});
  return elements.get(id);
 };
 const sent=[],rest=[];
 let responseCount=0;
 const context=vm.createContext({document:{getElementById:el,createElement:()=>({})},crypto:require('node:crypto').webcrypto,
  localTime:()=> '10:01',offset:()=>'-05:00',WorkoutRestUI:{startAfterSet:v=>rest.push(v)},window:{confirm:()=>true}});
 vm.runInContext(fs.readFileSync(require.resolve('../live-sets.js'),'utf8')+'\nthis.controller=WorkoutLiveSetsUI;',context);
 const data={visits:[{id,status:'active'}],entries:[]};
 context.controller.init(async payload=>{
  sent.push(JSON.stringify(payload));responseCount++;
  if(responseCount===1)throw Error('Connection lost');
  return {duplicate:true,entry:{id:'one',visit_id:id,live_strength:true,exercise:'bench press',sets_detail:[payload.set]}};
 },async()=>{});
 context.controller.load(data);
 const submit=()=>el('liveSetForm').events.submit({preventDefault(){}});
 submit();await new Promise(r=>setImmediate(r));
 assert.equal(el('liveSetSave').textContent,'Retry same set');
 assert.equal(el('liveSetExercise').disabled,true);
 assert.equal(rest.length,0);
 submit();await new Promise(r=>setImmediate(r));
 assert.equal(sent.length,2);assert.equal(sent[0],sent[1],'retry sends exact previous payload');
 assert.equal(rest.length,1);assert.equal(el('liveSetSave').textContent,'Log set');
 assert.match(el('liveSetStatus').textContent,/no duplicate/);
 assert.equal(el('liveSetSummary').children[0].textContent,'bench press · 1 saved set');
 context.controller.load({visits:[{id,status:'finished'}],entries:[]});
 assert.equal(el('liveSetsPanel').hidden,true);submit();assert.equal(sent.length,2);
 console.log('Passed lost-response retry, exact payload, UI feedback and acknowledged auto-rest.');
})().catch(e=>{console.error(e);process.exitCode=1;});
assert.equal(live.restDefault([{exercise:'bench press',live_rest_seconds:120,live_rest_at:1},{exercise:'bench press',live_rest_seconds:180,live_rest_at:2}],'Bench Press'),180);
assert.equal(live.restDefault([],'deadlift'),90);
assert.equal(live.request(id,op,'press','10','75','','10:01','-05:00','120').rest_seconds,120);
assert.throws(()=>live.request(id,op,'press','10','75','','10:01','-05:00','601'));
assert.deepEqual(live.correction({id:'one',visit_id:id,_revision:'rev'},0,op,'11','75','fixed'),{visit_id:id,entry_id:'one',expected_revision:'rev',set_index:0,operation_id:op,set:{reps:11,weight_lb:75,note:'fixed'}});
console.log('Passed per-exercise rest defaults and exact correction requests.');

const pendingCorrection={kind:'correct_live_set',visitDate:'2026-12-17',exercise:'bench press',request:{...live.correction({id:'one',visit_id:id,_revision:'before'},0,op,'11','75','fixed')}};
const result=live.pendingDetails(pendingCorrection,[{id,date:'2026-12-17',status:'finished'}],[{id:'one',exercise:'bench press',_revision:'after',sets_detail:[{reps:10,weight_lb:70,note:'original'}],live_set_operations:{[op]:'receipt'}}],(key,value)=>value+' lb');
assert.match(result.summary,/Pending: 11 reps · 75 lb/);assert.match(result.summary,/2026-12-17 · Finished visit/);assert.match(result.comparison,/Current saved: 10 reps · 70 lb/);assert.match(result.comparison,/Saved revision changed/);assert.match(result.comparison,/Matching server operation ID/);
const timed={kind:'log_offline_exercise',visitDate:'2026-12-17',request:{visit_id:id,operation_id:op,exercise:'walking',time_local:'09:15',utc_offset:'-05:00',entry:{date:'2026-12-17',duration_minutes:33,duration_seconds:18,distance_miles:3.1,source_units:{distance_miles:{value:5,unit:'km'}},heart_rate_bpm:110,notes:'synthetic'}}};
assert.match(live.pendingDetails(timed,[],[]).summary,/33m 18s · 5 km · 110 bpm · synthetic · 2026-12-17 09:15 -05:00 · Original visit unavailable/);
const recovery=live.recoveryDocument([pendingCorrection,timed]);assert.equal(recovery.format,'workout-tracker-pending-recovery');assert.deepEqual(recovery.operations.map(o=>o.request),[pendingCorrection.request,timed.request]);assert.equal(recovery.operations[0].visit_date,'2026-12-17');assert.equal(Object.hasOwn(recovery,'account_scope'),false);
console.log('Passed recovery detail comparison and exact local export reference.');
