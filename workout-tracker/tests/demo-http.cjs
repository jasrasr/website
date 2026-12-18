/* File Name: demo-http.cjs
Author: Jason Lamb (with help from ChatGPT)
Description: Exercise actual PHP demo HTTP routes and two independent cookie sessions.
Revision: 1.0.0 | Created/modified 2026-12-18 */
'use strict';
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),net=require('node:net'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const project=path.resolve(__dirname,'..'),repo=path.dirname(project),fixture=path.join(project,'fixtures/demo-seed.json'),seed=fs.readFileSync(fixture);
const start=async enabled=>{
 const probe=net.createServer();await new Promise(resolve=>probe.listen(0,'127.0.0.1',resolve));const port=probe.address().port;await new Promise(resolve=>probe.close(resolve));
 const child=spawn('php',['-S','127.0.0.1:'+port,'-t',repo],{cwd:repo,env:{...process.env,WORKOUT_DEMO_ENABLED:enabled?'1':'0'}});
 let logs='';child.stderr.on('data',chunk=>{logs+=chunk;});const base='http://127.0.0.1:'+port+'/workout-tracker/demo.php';
 for(let i=0;i<80;i++){try{await fetch(base);return {child,base,logs:()=>logs};}catch(_){await new Promise(resolve=>setTimeout(resolve,100));}}
 child.kill();throw Error('PHP test server did not start: '+logs);
};
const request=(url,cookie,body)=>fetch(url,{redirect:'manual',headers:{...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/x-www-form-urlencoded'}:{})},...(body?{method:'POST',body:new URLSearchParams(body)}:{})});
function getCookie(response){const values=response.headers.getSetCookie();const cookie=values.filter(x=>x.startsWith('workout_demo_v1=')&&!x.startsWith('workout_demo_v1=;')).at(-1);assert.ok(cookie,values.join('; '));assert.match(cookie,/secure/i);assert.match(cookie,/HttpOnly/i);assert.match(cookie,/SameSite=Strict/i);assert.match(cookie,/path=\/workout-tracker\/demo.php/i);return cookie.split(';')[0];}
(async()=>{
 let server;const demoRoot=path.join(project,'storage/demo');
 // This test runs only against the CI checkout, never a hosted instance.
 assert.equal(fs.existsSync(demoRoot),false,'Do not run HTTP regression against existing demo data');
 const sentinel=path.join(project,'storage',crypto.createHash('sha256').update('synthetic-real-account-fixture').digest('hex')+'.json');
 assert.equal(fs.existsSync(sentinel),false);fs.mkdirSync(path.dirname(sentinel),{recursive:true});fs.writeFileSync(sentinel,'{"schemaVersion":1,"records":[{"sentinel":"real-account-isolation-test"}]}\n');
 const untouched=fs.readFileSync(sentinel);
 try{
  server=await start(false);assert.equal((await request(server.base)).status,404);server.child.kill();server=await start(true);
  const base=server.base,api=base+'?api=1';
  assert.equal((await request(api)).status,401);
  assert.equal((await request(base,null,{action:'demo_login',username:'Demo',password:'bad'})).status,401);
  const login=async()=>{const response=await request(base,null,{action:'demo_login',username:'Demo',password:'demo'});assert.equal(response.status,303,await response.text());return getCookie(response);};
  const a=await login(),b=await login();assert.notEqual(a,b);
  const data=async cookie=>{const response=await request(api,cookie);assert.equal(response.status,200,await response.clone().text());return response.json();};
  const before=await data(a),other=await data(b);assert.equal(before.entries.length,266);assert.equal(before.visits.length,70);assert.equal(before.membership.monthly_cents,3000);assert.equal(before.planner_error,undefined);assert.equal(before.dashboard_error,undefined);assert.equal(before.ai_available,false);assert.equal(before.backup_available,false);assert.equal(before.demo_mode,true);assert.notEqual(before.account_scope,other.account_scope);
  const html=await (await request(base,a)).text();assert.match(html,/Demo session · synthetic data/);assert.doesNotMatch(html,/User Management<\/a>/);
  const post=(cookie,csrf,action,extra={})=>request(api,cookie,{csrf,action,...extra});
  assert.equal((await post(a,other.csrf,'save',{exercise:'walking',date:'2026-12-17'})).status,403);
  const saved=await post(a,before.csrf,'save',{exercise:'walking',date:'2026-12-17',duration_minutes:'12',notes:'Isolated synthetic change'});assert.equal(saved.status,201,await saved.text());
  assert.equal((await data(a)).entries.length,267);assert.equal((await data(b)).entries.length,266);
  for(const action of ['parse_ai','parse','ai_settings','ai_shared','ai_models','ai_test','ai_coach_preview','ai_coach','append_photos','preview_import','commit_import','export_backup','export_recovery','log_offline_exercise','unknown'])assert.equal((await post(a,before.csrf,action)).status,403,action);
  assert.equal((await request(base+'?photo='+before.entries[0].id,a)).status,404);
  assert.equal((await request(base,a,{action:'demo_reset',csrf:other.csrf})).status,403);
  const reset=await request(base,a,{action:'demo_reset',csrf:before.csrf});assert.equal(reset.status,303,await reset.text());const fresh=getCookie(reset);assert.notEqual(fresh,a);
  assert.equal((await request(api,a)).status,401);const freshData=await data(fresh);assert.equal(freshData.entries.length,266);assert.notEqual(freshData.account_scope,before.account_scope);
  assert.equal((await request(base,fresh,{action:'demo_logout',csrf:freshData.csrf})).status,303);assert.equal((await request(api,fresh)).status,401);assert.equal((await data(b)).entries.length,266);
  assert.deepEqual(fs.readFileSync(sentinel),untouched);assert.deepEqual(fs.readFileSync(fixture),seed);
  // A query parameter and a demo cookie cannot select demo mode in index.php.
  const real=await request(base.replace('demo.php','index.php')+'?api=1&demo=1',b);assert.notEqual(real.status,200);
  console.log('Demo HTTP login, two-cookie mutation isolation, AI/upload/import denial, CSRF, reset/logout and real-route separation passed.');
 }catch(error){if(server)console.error(server.logs());throw error;}
 finally{server?.child.kill();fs.rmSync(demoRoot,{recursive:true,force:true});fs.unlinkSync(sentinel);}
})().catch(error=>{console.error(error);process.exitCode=1;});
