/* File Name: units.test.cjs
Author: Jason Lamb (with help from ChatGPT)
Description: Exact canonical and original-unit preservation regression tests.
Revision: 1.0.0 | Created/modified 2026-12-18 */
'use strict';
const assert=require('node:assert/strict'),U=require('../units.js');
const control=(field)=>({value:'',dataset:{field},name:field,validity:{badInput:false}});
const distance=control('distance_miles'),weight=control('weight_lb'),speed=control('speed_mph'),caption={textContent:'Distance'};
const root={querySelectorAll:()=>[distance,weight,speed]};
U.bind(distance,'distance_miles',caption,3/1.609344,{value:3,unit:'km'},100000);
U.bind(weight,'weight_lb',null,135,null,10000);
U.bind(speed,'speed_mph',null,null,null,100000);
for(let i=0;i<50;i++){U.setMode('metric',root);assert.equal(distance.value,'3');assert.equal(caption.textContent,'Distance (km)');U.setMode('us',root);}
assert.deepEqual(U.read(distance),{value:3/1.609344,source:{value:3,unit:'km'}});
assert.deepEqual(U.read(weight),{value:135,source:null});
U.setMode('metric',root);
weight.value='70.123456789';
speed.value='12.345';
let row=U.collect(root,'input',{});
assert.equal(row.weight_lb,70.123456789/0.45359237);
assert.deepEqual(row.source_units.weight_lb,{value:70.123456789,unit:'kg'});
assert.equal(row.speed_mph,12.345/1.609344);
for(let i=0;i<50;i++){U.setMode('us',root);U.setMode('metric',root);}
assert.equal(U.read(weight).value,row.weight_lb);
assert.deepEqual(U.read(weight).source,row.source_units.weight_lb);
assert.equal(U.format('distance_miles',1),'1.609 km');
assert.equal(U.label('total_volume_lb','Volume'),'Total volume (kg)');
weight.value='-2';U.setMode('us',root);assert.throws(()=>U.read(weight));weight.value='75';assert.equal(U.read(weight).value,75);
speed.validity.badInput=true;speed.value='';U.setMode('metric',root);speed.validity.badInput=false;assert.throws(()=>U.read(speed));speed.value='12';assert.equal(U.read(speed).value,12/1.609344);
distance.value='';assert.equal(U.collect(root,'input',{}).distance_miles,null);
assert.equal(U.read(distance).source,null);
console.log('Workout unit conversion, original measurement and invalid input tests passed.');

const rd=control('distance_miles'),rs=control('speed_mph');
U.bind(rd,'distance_miles',caption,1500/1609.344,{value:1500,unit:'m'});
U.bind(rs,'speed_mph',null,null);U.setExercise(rd,'row machine');U.setExercise(rs,'rowing');
assert.equal(rd.value,'1500');assert.equal(caption.textContent,'Distance (m)');rs.value='150';
assert.deepEqual(U.read(rs),{value:150/(1609.344/60),source:{value:150,unit:'m/min'}});
assert.equal(U.format('speed_mph',150/(1609.344/60),'rowing'),'150 m/min');
U.setMode('us',{querySelectorAll:()=>[rd,rs]});assert.equal(rd.value,'1500');assert.equal(rs.value,'150');
