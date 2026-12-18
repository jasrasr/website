/* File Name: offline-connect.js
Author: Jason Lamb (with help from ChatGPT)
Description: Authenticated offline opt-in, service worker registration, and sign-out revocation.
Revision: 1.0.0 | Created/modified 2026-12-18 */
'use strict';
const WorkoutOffline=(()=>{
 let data=null,registration=null;
 const C=WorkoutOfflineContext,el=id=>document.getElementById(id);
 const supported=()=>isSecureContext&&'serviceWorker' in navigator&&'indexedDB' in window;
 function render(){
  const context=C.read(),enabled=context&&context.scope===data?.account_scope;
  el('offlineEnable').hidden=!!enabled;el('offlineDisableOnline').hidden=!enabled;
  el('offlineEnable').disabled=!supported()||!data?.account_scope;
  el('offlineAvailability').textContent=enabled?
   'Offline logging is enabled on this trusted device for 24 hours after the last authenticated refresh. Queued records sync only after the same account reconnects.':
   'Optional: keep a minimal offline visit on this trusted device. Private dashboard pages, photos and API responses are never cached.';
 }
 async function register(){
  if(!supported())return;
  if(!registration)registration=navigator.serviceWorker.register('offline-sw.js',{scope:'./'}).catch(()=>{registration=null;throw Error('Offline shell could not be installed.');});
  return registration;
 }
 async function enable(){
  if(!data?.account_scope||!supported())return;
  if(!confirm('Enable offline logging on this trusted device? Anyone with access to this browser profile may access the minimal offline visit until you sign out, disable it or it expires.'))return;
  const scope=data.account_scope;
  try{
   el('offlineEnable').disabled=true;await register();
   let timeout;try{await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Offline shell did not install. Try again online.')),15000);})]);}finally{clearTimeout(timeout);}
   if(data?.account_scope!==scope)throw Error('Account changed. Enable offline logging again for the current account.');
   C.write(scope,(data.visits||[]).find(v=>v.status!=='finished'),data.dashboard?.units);render();
  }catch(e){el('offlineAvailability').textContent=e.message;el('offlineEnable').disabled=false;}
 }
 function init(){
  if(document.body?.dataset.demo==='true')return;
  el('offlineEnable').addEventListener('click',enable);
  el('offlineDisableOnline').addEventListener('click',()=>{C.revoke();render();});
  document.querySelector('.logout-form')?.addEventListener('submit',event=>{if(!event.defaultPrevented)C.revoke();});
 }
 function load(next){if(next.demo_mode)return;data=next;C.sync(data);render();}
 function revoke(){C.revoke();data=null;render();}
 return {init,load,revoke};
})();
