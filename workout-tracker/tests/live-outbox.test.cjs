/* File Name: live-outbox.test.cjs
Author: Jason Lamb (with help from ChatGPT)
Description: Synthetic IndexedDB account isolation and transaction receipt regression.
Revision: 1.0.0 | Created/modified 2026-12-18 */
'use strict';
const assert=require('node:assert/strict'),rows=new Map();
let queue=Promise.resolve();
const clone=x=>x===undefined?undefined:structuredClone(x);
const db={createObjectStore(){},transaction(){
 const tx={objectStore(){return {
  get(key){const request={};queue=queue.then(()=>new Promise(resolve=>setImmediate(()=>{
   request.result=clone(rows.get(key));request.onsuccess();
   if(!tx.aborted)tx.oncomplete();resolve();
  })));return request;},
  put(value,key){rows.set(key,clone(value));},delete(key){rows.delete(key);}
 };},abort(){this.aborted=true;this.onabort?.();}};
 return tx;
}};
global.indexedDB={open(){const request={result:db};setImmediate(()=>{request.onupgradeneeded?.();request.onsuccess();});return request;}};
const outbox=require('../live-outbox.js');
(async()=>{
 const a='a'.repeat(64),b='b'.repeat(64);
 const first={kind:'log_live_set',request:{operation_id:'1',set:{reps:10}},autoRest:true};
 const second={kind:'correct_live_set',request:{operation_id:'2',set:{reps:8}},autoRest:false};
 assert.deepEqual(await outbox.claim(a,first),first);assert.deepEqual(await outbox.read(a),first);
 assert.equal(await outbox.read(b),null,'No cross-account reads');
 assert.deepEqual(await outbox.claim(a,second),first,'An outstanding operation cannot be overwritten');
 assert.deepEqual(await outbox.claim(b,second),second);
 assert.equal(await outbox.clear(a,'2'),false);assert.deepEqual(await outbox.read(a),first);
 assert.equal(await outbox.clear(a,'1'),true);assert.equal(await outbox.read(a),null);
 assert.deepEqual(await outbox.read(b),second);
 const simultaneous=await Promise.all([outbox.claim(a,first),outbox.claim(a,second)]);
 assert.deepEqual(simultaneous,[first,first]);
 await assert.rejects(()=>outbox.read('other'));
 console.log('Passed account-scoped recovery, compare-and-set, exact clear and concurrent claims.');
})().catch(e=>{console.error(e);process.exitCode=1;});
