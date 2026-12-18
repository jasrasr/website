/* File Name: live-outbox.js
Author: Jason Lamb (with help from ChatGPT)
Description: Account-scoped FIFO IndexedDB recovery for a bounded queue of pending set writes.
Revision: 1.1.0 | Created/modified 2026-12-18 */
'use strict';
const WorkoutOutbox=(()=>{
 let opening=null;
 function db(){
  if(!opening)opening=new Promise((resolve,reject)=>{
   const request=indexedDB.open('jasr-workout-live-outbox',1);
   request.onupgradeneeded=()=>request.result.createObjectStore('pending');
   request.onsuccess=()=>resolve(request.result);
   request.onerror=()=>reject(request.error||Error('Browser storage unavailable.'));
   request.onblocked=()=>reject(Error('Browser storage is blocked.'));
  }).catch(error=>{opening=null;throw error;});
  return opening;
 }
 async function transaction(scope,mode,transform){
  if(!/^[a-f0-9]{64}$/.test(scope))throw Error('Invalid account scope.');
  const connection=await db();
  return new Promise((resolve,reject)=>{
   const tx=connection.transaction('pending',mode),store=tx.objectStore('pending');
   let result;
   tx.oncomplete=()=>resolve(result);
   tx.onerror=tx.onabort=()=>reject(tx.error||Error('Browser storage write failed.'));
   const get=store.get(scope);
   get.onsuccess=()=>{
    try{
     const previous=get.result??null;
     const change=transform(previous);
     result=change.result;
     if(change.remove)store.delete(scope);
     else if(change.value)store.put(change.value,scope);
    }catch(error){tx.abort();reject(error);}
   };
  });
 }
 // An older v2.2.4 single record is interpreted as a one-item queue.
 const operation=record=>record?.request?.operation_id;
 const queue=old=>Array.isArray(old)?old:old?[old]:[];
 const list=scope=>transaction(scope,'readonly',old=>({result:queue(old)}));
 const read=scope=>transaction(scope,'readonly',old=>({result:queue(old)[0]??null}));
 const claim=(scope,record)=>transaction(scope,'readwrite',old=>{
  const items=queue(old),head=items[0];
  if(head)return {result:head}; // even an ID match must retain the exact saved payload
  return {result:record,value:[record]};
 });
 const enqueue=(scope,record)=>transaction(scope,'readwrite',old=>{
  const items=queue(old),id=operation(record);
  if(!['log_live_set','log_offline_exercise'].includes(record?.kind)||typeof id!=='string'||!id)throw Error('Only new completed workouts can be queued.');
  const existing=items.find(item=>operation(item)===id);
  if(existing){
   if(JSON.stringify(existing)!==JSON.stringify(record))throw Error('This operation ID already has different details.');
   return {result:items};
  }
  if(items.length>=100)throw Error('Offline queue is full. Sync or review pending sets before adding more.');
  const next=[...items,record];
  return {result:next,value:next};
 });
 const clear=(scope,id)=>transaction(scope,'readwrite',old=>{
  const items=queue(old);
  if(operation(items[0])!==id)return {result:false};
  const remaining=items.slice(1);
  return remaining.length?{result:true,value:remaining}:{result:true,remove:true};
 });
 return {read,list,claim,enqueue,clear};

})();
if(typeof module==='object'&&module.exports)module.exports=WorkoutOutbox;
