/* File Name: offline-sw.js
Author: Jason Lamb (with help from ChatGPT)
Description: Scope-restricted, static-only offline shell; never cache authenticated or API responses.
Revision: 1.0.0 | Created/modified 2026-12-18 */
'use strict';
const scope=self.registration.scope;
const prefix='jasr-workout-offline-shell:'+scope+':';
const cacheName=prefix+'4';
const files=['offline.html','offline.css','offline-context.js','offline-shell.js','live-outbox.js','units.js','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable-512.png','apple-touch-icon.png'];
const urls=new Set(files.map(file=>new URL(file,scope).href));
const offlineURL=new URL('offline.html',scope).href;
const entryURLs=new Set([scope,new URL('index.php',scope).href]);
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  // Only known static assets. Reject redirects or failed partial installs.
  for(const url of urls){
   const res=await fetch(url,{cache:'reload',credentials:'omit',redirect:'error'});
   if(!res.ok||res.redirected)throw Error('Static offline asset unavailable.');
   await cache.put(url,res);
  }
  await self.skipWaiting();
 })());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  for(const key of await caches.keys())if(key.startsWith(prefix)&&key!==cacheName)await caches.delete(key);
  await self.clients.claim();
 })());
});
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET')return;
 // Never intercept authenticated JSON, images, a sign-in redirect,
 // user-management, or any query-bearing entry URL.
 if(urls.has(req.url)){
  event.respondWith((async()=>{
   const cached=await (await caches.open(cacheName)).match(req.url);
   return cached||fetch(req);
  })());
 }else if(req.mode==='navigate'&&entryURLs.has(req.url)){
  event.respondWith((async()=>{
   try{return await fetch(req);}catch(error){
    const cached=await (await caches.open(cacheName)).match(offlineURL);
    if(cached)return cached;
    throw error;
   }
  })());
 }
});
