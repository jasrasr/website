/* File Name: dashboard.test.cjs
Author: Jason Lamb (with help from ChatGPT)
Description: Test neutral unit conversion, measurement ranges and weekly recap.
Revision: 1.0.0 | Created 2026-12-18 | Modified 2026-12-18 */
'use strict';
const assert=require('node:assert/strict'),A=require('../dashboard-analytics.js'),M=require('../membership.js'),fs=require('node:fs'),vm=require('node:vm');
const T=vm.runInNewContext(fs.readFileSync(require.resolve('../duration-trends.js'),'utf8')+';WorkoutTrends;'),Advanced=vm.runInNewContext(fs.readFileSync(require.resolve('../advanced.js'),'utf8')+';WorkoutAdvanced;');
const today='2026-12-18',s={units:'metric',profile:{birth_date:'1980-01-01',height:{value:70,unit:'in'}},measurements:[
 {id:'1',date:'2026-12-01',created_at:'2026-12-01T12:00:00Z',weight:{value:200,unit:'lb'},deleted_at:null},
 {id:'2',date:'2026-12-17',created_at:'2026-12-17T12:00:00Z',weight:{value:90,unit:'kg'},deleted_at:null},
 {id:'3',date:'2026-12-18',created_at:'2026-12-18T12:00:00Z',weight:{value:91,unit:'kg'},deleted_at:'now'}]};
assert.equal(A.measurements(s,today,30).length,2);
assert.equal(A.measurements(s,today,2).length,1);
assert.equal(A.measurements(s,today,90)[0].displayWeight,200*0.45359237);
assert.ok(Math.abs(A.measurements(s,today,90)[1].bmi-90/(70*2.54/100)**2)<1e-10);
assert.equal(A.bmi(s.measurements[1],{...s.profile,birth_date:null}),null);
assert.equal(A.bmi(s.measurements[1],{...s.profile,birth_date:'2010-01-01'}),null);
assert.equal(A.measurements({...s,units:'us'},today,90)[0].displayWeight,200);
assert.equal(s.measurements[0].weight.unit,'lb','Original data not converted in place');
assert.equal(A.age('1980-12-19',today),45);
const records=[
 {date:'2026-12-04',exercise:'leg press',visit_id:'1',sets_detail:[{reps:8,weight_lb:20}]},
 {date:'2026-12-08',exercise:'leg press',visit_id:'2',sets_detail:[{reps:10,weight_lb:20}]},
 {date:'2026-12-13',exercise:'leg press',visit_id:'3',sets_detail:[{reps:11,weight_lb:20}]},
 {date:'2026-12-13',exercise:'bike',visit_id:'3',duration_minutes:20},
 {date:'2026-12-15',exercise:'bike',visit_id:'4',home_workout:true,duration_minutes:25,duration_seconds:30},
 {date:'2026-12-17',exercise:'treadmill',visit_id:'5',duration_minutes:500,deleted_at:'now'},
 {date:'2026-12-19',exercise:'bike',visit_id:'6',duration_minutes:60}
];
const recap=A.summary(records,[],null,today,{...M,totalMinutes:T.totalMinutes,stats:Advanced.stats});
assert.deepEqual(recap.current,{days:2,gym:1,home:1,entries:3,minutes:45.5});
assert.equal(recap.prior.days,1);
assert.equal(recap.records.find(r=>r.exercise==='leg press'&&r.label==='Reps at 20 lb').value,11);
assert.ok(recap.wins.some(r=>r.label==='Reps at 20 lb'&&r.value===11));
assert.ok(!recap.records.some(r=>r.exercise==='treadmill'));
console.log('Passed dashboard recap, neutral measurement ranges, exact unit conversions, adult-only BMI and authoritative exercise records.');
