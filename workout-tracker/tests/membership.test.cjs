'use strict';
const assert=require('node:assert/strict');
const M=require('../membership.js');
const cfg={start_date:'2026-06-10',initial_cents:6000,first_month:'2026-07',billing_day:14,monthly_cents:3000,legacy_grouping:'date',end_date:null,
 corrections:[{month:'2026-07',date:'2026-07-15',cents:3000},{month:'2026-08',date:'2026-08-12',cents:3000}]};
const records=[
 {date:'2026-07-15',session_id:'legacy1'}, {date:'2026-07-15',session_id:'legacy2'},
 {date:'2026-08-11',visit_id:'a'}, {date:'2026-08-12',visit_id:'b'}, {date:'2026-08-12',visit_id:'b'},
 {date:'2026-08-12',visit_id:'c'}, {date:'2026-08-12',visit_id:'home',home_workout:true},
 {date:'2026-08-13',visit_id:'deleted',deleted_at:'2026-08-14T00:00:00Z'},
 {date:'2026-09-14',visit_id:'future'}
];
const snapshot=JSON.stringify([cfg,records]);
let stats=M.calculate(cfg,records,'2026-08-20');
assert.equal(stats.totalCents,12000);
assert.equal(stats.totalVisits,4);
assert.equal(stats.lifetimePerVisit,3000);
assert.equal(stats.cycles[0].visits,0);
assert.equal(stats.cycles[0].perVisit,null);
assert.equal(stats.cycles[1].visits,2);
assert.equal(stats.current.visits,2);
assert.equal(stats.current.perVisit,1500);
assert.equal(stats.nextCurrent,1000);
assert.equal(stats.nextLifetime,2400);
assert.equal(stats.current.end,'2026-09-14');
assert.equal(M.calculate({...cfg,corrections:cfg.corrections.slice(0,1)},records,'2026-08-20').current.visits,0);
assert.equal(M.calculate({...cfg,corrections:cfg.corrections.slice(0,1)},records,'2026-08-20').cycles[1].visits,4);
assert.equal(M.calculate(cfg,records,'2026-09-14').current.confirmed,false);
assert.equal(M.calculate(cfg,records,'2026-09-14').totalCents,15000);
assert.equal(M.calculate({...cfg,end_date:'2026-08-20'},records,'2026-09-14').current,null);
assert.equal(M.calculate({...cfg,end_date:'2026-08-20'},records,'2026-09-14').nextLifetime,null);
assert.equal(M.calculate(cfg,records,'2026-06-01').totalCents,0);
assert.equal(M.calculate(cfg,[],'2026-08-20').lifetimePerVisit,null);
assert.equal(M.scheduledDate('2028-02',31),'2028-02-29');
assert.equal(M.scheduledDate('2027-02',31),'2027-02-28');
assert.equal(M.visits(records,'session','2026-08-20').length,6);
assert.equal(JSON.stringify([cfg,records]),snapshot);
console.log('Passed membership billing boundaries, zero visits, corrections, same-day visits, home exclusion, assumed charges, cancellation, leap days and nonmutation.');

const fs=require('node:fs'),path=require('node:path');
const fixture=name=>JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures',name),'utf8')).records;
const demo=M.calculate(fixture('demo-membership.example.json')[0],fixture('demo-workouts.example.json'),'2026-12-17');
assert.equal(demo.totalCents,21000);
assert.ok(demo.totalVisits>50&&demo.totalVisits<90);
assert.equal(demo.cycles.length,7);
console.log('Passed synthetic six-month $30 membership demo fixture.');
