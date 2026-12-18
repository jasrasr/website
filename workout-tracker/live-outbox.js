/* File Name: live-outbox.js
Author: Jason Lamb (with help from ChatGPT)
Description: Account-scoped, compare-and-set IndexedDB recovery for a pending set write.
Revision: 1.0.0 | Created/modified 2026-12-18 */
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
 const operation=record=>record?.request?.operation_id;
 const read=scope=>transaction(scope,'readonly',old=>({result:old}));
 const claim=(scope,record)=>transaction(scope,'readwrite',old=>{
  if(old&&operation(old)!==operation(record))return {result:old};
  return {result:record,value:record};
 });
 const clear=(scope,id)=>transaction(scope,'readwrite',old=>({result:operation(old)===id,remove:operation(old)===id}));
 return {read,claim,clear};
})();
if(typeof module==='object'&&module.exports)module.exports=WorkoutOutbox;
