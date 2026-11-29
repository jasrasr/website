#!/usr/bin/env node
/**
 * Check primary provider pages for content changes without changing models or graphics.
 *
 * node scripts/check-sources.cjs                         # read-only; outputs JSON summary
 * node scripts/check-sources.cjs --write                 # persist source-checks.json
 * node scripts/check-sources.cjs --include-secondary     # include discovery aggregators
 * node scripts/check-sources.cjs --limit 3 --report out.json
 *
 * A changed web page is ONLY a candidate for human review, NOT a new model.
 */
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const registryPath=path.join(root,'data','sources.json');
const statePath=path.join(root,'data','source-checks.json');
const hash=value=>crypto.createHash('sha256').update(value).digest('hex');
const args=process.argv.slice(2);
const has=flag=>args.includes('--'+flag);
const arg=flag=>{const i=args.indexOf('--'+flag);return i<0?null:args[i+1];};
const timeoutMs=12000;
function validateRegistry(registry){
 if(registry?.schema_version!==1||!Array.isArray(registry.sources))throw Error('Invalid source registry');
 const ids=new Set(),urls=new Set();
 for(const s of registry.sources){
  if(!/^[a-z0-9-]+$/.test(s.id)||!s.provider||!['official','secondary'].includes(s.tier)||!Number.isInteger(s.priority)||typeof s.enabled!=='boolean')throw Error('Invalid registry record '+JSON.stringify(s));
  const u=new URL(s.url);
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hostname==='localhost'||!u.hostname.includes('.'))throw Error('Unsupported source URL '+s.url);
  if(ids.has(s.id)||urls.has(u.href))throw Error('Duplicate source id/URL '+s.id);
  ids.add(s.id);urls.add(u.href);
 }
 return registry.sources.length;
}
function normalize(text,contentType){
 // Site markup changes may cause false positives; this is a discovery signal only.
 if(/html/i.test(contentType)){
  text=text.replace(/<script\b[^>]*>[\s\S]*?<\/script\s*>/gi,' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style\s*>/gi,' ')
    .replace(/<[^>]+>/g,' ')
    .replace(/&(?:nbsp|amp|quot|lt|gt);/gi,' ');
 }
 return text.replace(/\s+/g,' ').trim();
}
async function checkOne(source,prior,fetcher=fetch,now=()=>new Date().toISOString()){
 const time=now();
 const headers={'User-Agent':'AIModelTimelineSourceChecker/1.0 (read-only; no auto publishing)','Accept':'text/html,application/json,text/plain'};
 if(prior?.etag)headers['If-None-Match']=prior.etag;
 if(prior?.last_modified)headers['If-Modified-Since']=prior.last_modified;
 try{
  const response=await fetcher(source.url,{headers,redirect:'follow',signal:AbortSignal.timeout(timeoutMs)});
  const final=new URL(response.url||source.url);
  if(final.protocol!=='https:')throw Error('Non-HTTPS redirect blocked');
  if(response.status===304){
   if(!prior?.content_sha256)throw Error('304 response without a baseline');
   return {result:{id:source.id,provider:source.provider,status:'unchanged',http_status:304,checked_at:time},next:{...prior,last_checked_at:time,last_status:'unchanged'}};
  }
  if(!response.ok)throw Error('HTTP '+response.status);
  const type=response.headers.get('content-type')||'';
  if(!/(html|json|text|xml)/i.test(type))throw Error('Unsupported content type '+type);
  const body=await response.text();
  if(body.length>3_000_000)throw Error('Document too large to hash safely');
  const normalized=normalize(body,type);
  if(!normalized)throw Error('Empty page content');
  const fingerprint=hash(normalized);
  const status=!prior?.content_sha256?'baseline':prior.content_sha256===fingerprint?'unchanged':'changed';
  return {result:{id:source.id,provider:source.provider,url:source.url,status,http_status:response.status,checked_at:time},next:{
   content_sha256:fingerprint,etag:response.headers.get('etag')||null,last_modified:response.headers.get('last-modified')||null,
   last_checked_at:time,last_success_at:time,last_status:status,source_url:source.url
  }};
 }catch(error){
  return {result:{id:source.id,provider:source.provider,url:source.url,status:'error',checked_at:time,error:String(error.message||error)},next:prior||null};
 }
}
async function run(){
 if(has('help')){console.log('Usage: node scripts/check-sources.cjs [--write] [--include-secondary] [--limit N] [--report filename]');return;}
 const registry=JSON.parse(fs.readFileSync(registryPath,'utf8'));
 validateRegistry(registry);
 const state=JSON.parse(fs.readFileSync(statePath,'utf8'));
 if(state.schema_version!==1||!state.checks||Array.isArray(state.checks))throw Error('Invalid source state');
 const lim=arg('limit')===null?Infinity:Number(arg('limit'));
 if(!(lim===Infinity||(Number.isInteger(lim)&&lim>=1)))throw Error('--limit must be a positive integer');
 const sources=registry.sources.filter(s=>s.enabled&&(s.tier==='official'||has('include-secondary'))).sort((a,b)=>a.priority-b.priority||a.id.localeCompare(b.id)).slice(0,lim);
 const results=[];
 for(const s of sources){
  const c=await checkOne(s,state.checks[s.id]);
  results.push(c.result);
  if(c.next)state.checks[s.id]=c.next;
  console.error(s.id+': '+c.result.status+(c.result.error?' ('+c.result.error+')':''));
 }
 const counts=Object.fromEntries(['baseline','changed','unchanged','error'].map(status=>[status,results.filter(x=>x.status===status).length]));
 const report={generated_at:new Date().toISOString(),project:'ai-model-timeline',checked:results.length,counts,
  action_required:counts.changed>0,notice:'Source changes require manual verification. No model is added and no graphic is regenerated automatically.',results};
 const rendered=JSON.stringify(report,null,2)+'\n';
 const reportPath=arg('report');
 if(reportPath)fs.writeFileSync(path.resolve(reportPath),rendered,'utf8');
 if(has('write')){
  fs.writeFileSync(statePath,JSON.stringify(state,null,2)+'\n','utf8');
  console.error('Saved state to '+statePath);
 }
 process.stdout.write(rendered);
 if(counts.error>0)process.exitCode=1;
}
if(require.main===module)run().catch(err=>{console.error(err.stack||String(err));process.exitCode=1;});
module.exports={validateRegistry,normalize,checkOne};
