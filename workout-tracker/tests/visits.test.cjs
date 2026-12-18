'use strict';
const assert=require('node:assert/strict');
const clock=require('../visits.js'),membership=require('../membership.js');
const active={status:'active',activity_at:1000,running_since:900,elapsed_seconds:20};
assert.deepEqual(clock.snapshot(active,1100),{elapsed:220,stale:false});
assert.deepEqual(clock.snapshot(active,8200),{elapsed:120,stale:true});
assert.deepEqual(clock.snapshot({...active,status:'paused'},100000),{elapsed:20,stale:false});
assert.equal(clock.format(3661),'01:01:01');
const tracked=[{id:'a',date:'2026-12-17',home_workout:false},{id:'b',date:'2026-12-17',home_workout:false},{id:'c',date:'2026-12-17',home_workout:true}];
const rows=[{visit_id:'a',date:'2026-12-17'},{visit_id:'a',date:'2026-12-18'},{visit_id:'c',date:'2026-12-17'},{visit_id:'standalone',date:'2026-12-17'}];
assert.equal(membership.visits(rows,'date','2026-12-18',tracked).filter(v=>!v.home).length,3,'Anchored visits count once even with no exercises or changed exercise dates');
assert.equal(membership.visits(rows,'date','2026-12-18',tracked).filter(v=>v.home).length,1,'Home excluded');
console.log('Passed timestamp timer, pause, stale cutoff, multiple visits and membership deduplication.');
assert.deepEqual(clock.snapshot({...active,idle_seconds:900},1899),{elapsed:1019,stale:false});
assert.deepEqual(clock.snapshot({...active,idle_seconds:900},1900),{elapsed:120,stale:true});
assert.equal(clock.idleMinutes('45'),2700);
for(const bad of ['','14','481','45.5'])assert.throws(()=>clock.idleMinutes(bad));
const start=Date.parse('2026-12-17T15:13:27Z')/1000,end=start+3600;
const archived={id:'a',revision:3,date:'2026-12-17',status:'finished',home_workout:false,started_at:start,ended_at:end,elapsed_seconds:1234};
const correct=clock.correction(archived,clock.localStamp(start),clock.localStamp(end),String(1234/60),true);
assert.deepEqual(correct,{transition:'correct_visit',id:'a',revision:3,started_at:start,ended_at:end,date:archived.date,duration_seconds:1234,home_workout:true});
const changed=clock.correction(archived,clock.localStamp(start-86400),clock.localStamp(end-86400),'20',false);
assert.equal(changed.date,clock.localStamp(start-86400).slice(0,10));assert.equal(changed.duration_seconds,1200);
assert.throws(()=>clock.correction(archived,clock.localStamp(end+1),clock.localStamp(end),'20',false));
assert.throws(()=>clock.parseLocalStamp('2026-02-30T10:00'));
assert.equal(clock.canRestore({...archived,history:[{action:'correct_visit'}]}),true);
assert.equal(clock.canRestore({...archived,history:[{action:'restore_visit'}]}),false);
const historyRows=[{visit_id:'a',date:'2026-12-17',home_workout:false}];
const correctedAnchor={...archived,date:'2026-12-16',home_workout:true};
assert.deepEqual(membership.visits(historyRows,'date','2026-12-18',[correctedAnchor]),[{date:'2026-12-16',key:'2026-12-16|visit:a',home:true}]);
console.log('Passed custom cutoff, timestamp precision, correction/undo controls and membership reattribution.');

// DOM-backed flow: view any finished visit, attach a late exercise using its
// exact revision, edit historical metadata without touching the open visit.
(async()=>{
 const vm=require('node:vm'),fs=require('node:fs'),elements=new Map();
 const node=()=>({value:'',checked:false,disabled:false,hidden:false,textContent:'',dataset:{},children:[],events:{},
  replaceChildren(...items){this.children=items;this.value=items[0]?.value??'';},
  append(item){this.children.push(item);if(this.children.length===1)this.value=item.value;},
  addEventListener(name,callback){this.events[name]=callback;}});
 const el=id=>{if(!elements.has(id))elements.set(id,node());return elements.get(id);};
 const vmContext=vm.createContext({document:{getElementById:el,createElement:node},localDate:()=> '2026-12-17',setInterval:()=>{}});
 vm.runInContext(fs.readFileSync(require.resolve('../visits.js'),'utf8')+'\nthis.ui=WorkoutVisitUI;',vmContext);
 const open={...active,id:'open',revision:1,date:'2026-12-17',idle_seconds:1800,started_at:start,server_now:1100,home_workout:false};
 const earlier={...archived,id:'earlier',date:'2026-12-16',revision:7,started_at:start-86400,ended_at:end-86400,history:[]};
 let payloads=[];
 const dataset={visits:[older(),open,earlier],entries:[{visit_id:'earlier'}]};
 function older(){return {...archived,history:[{action:'correct_duration'}],server_now:1100};}
 vmContext.ui.init(async data=>{payloads.push(JSON.parse(JSON.stringify(data)));},async()=>vmContext.ui.load(dataset));
 vmContext.ui.load(dataset);
 assert.equal(el('visitIdle').value,'30');
 assert.equal(el('visitAttach').value,'active');
 assert.equal(el('visitCorrection').hidden,false,'History remains available when a visit is open');
 el('visitAttach').value='past:earlier';el('visitAttach').events.change();
 const body=new Map();vmContext.ui.attach([{date:'2026-12-16'}],body);
 assert.equal(body.get('visit_scope'),'finished');assert.equal(body.get('visit_revision'),'7');assert.equal(body.get('visit_id'),'earlier');
 assert.equal(el('manualDate').value,'2026-12-16');
 assert.throws(()=>vmContext.ui.attach([{date:'2026-12-17'}],new Map()));
 el('visitHistorySelect').value='earlier';el('visitHistorySelect').events.change();
 el('visitDuration').value='44';el('visitHistoryHome').checked=true;
 el('visitCorrect').events.click();await new Promise(r=>setImmediate(r));
 assert.equal(payloads[0].id,'earlier');assert.equal(payloads[0].revision,7);assert.equal(payloads[0].duration_seconds,2640);assert.equal(payloads[0].home_workout,true);
 assert.equal(el('visitStart').hidden,true,'Open visit preserved during history correction');
 console.log('Passed DOM historical selector, revision-bound late attachment and correction while another visit is open.');
})().catch(e=>{console.error(e);process.exitCode=1;});
const manual=clock.manualVisit('manual',clock.localStamp(start),clock.localStamp(end),'45',false);
assert.equal(manual.transition,'create_finished');assert.equal(manual.duration_seconds,2700);assert.equal(manual.started_at,start);
const openCorrection=clock.openCorrection(archived,clock.localStamp(start),'15');
assert.equal(openCorrection.started_at,start);assert.equal(openCorrection.duration_seconds,900);
const mixed=[{id:'one',_revision:'r',date:'2026-12-17',visit_id:'a'},{id:'two',_revision:'r',date:'2026-12-17',visit_id:'active'},{id:'three',_revision:'r',date:'2026-12-17',exercise:'row'}];
assert.deepEqual(clock.candidates(mixed,[{id:'active',status:'active'}],'a','2026-12-17').map(e=>e.id),['three']);
const grouped=clock.historyGroups(mixed,[{...archived,home_workout:true},{id:'active',date:'2026-12-17',status:'active',home_workout:false,started_at:end},{id:'empty',date:'2026-12-18',status:'finished',home_workout:false,started_at:end}], 'date');
assert.equal(grouped.length,4);assert.equal(grouped[0].key,'visit:empty');assert.equal(grouped.find(g=>g.key==='visit:a').home,true);
assert.equal(clock.historyGroups(mixed,[{...archived,home_workout:true}],'date',true,'home').length,1);
console.log('Passed manual historical visit, paused correction, grouping and location filtering.');
