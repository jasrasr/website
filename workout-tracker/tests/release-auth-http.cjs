/* File Name: release-auth-http.cjs
Author: Jason Lamb (with help from ChatGPT)
Description: Actual central identity and Workout Tracker HTTP authorization using an isolated tracked-only copy.
Revision: 1.0.0 | Created/modified 2026-12-18 */
'use strict';
const assert=require('node:assert/strict'),{spawn,execFileSync}=require('node:child_process'),net=require('node:net'),fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const repo=path.resolve(__dirname,'../..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'workout-release-auth-')),site=path.join(tmp,'site');
let child;
const port=async()=>{const s=net.createServer();await new Promise(r=>s.listen(0,'127.0.0.1',r));const p=s.address().port;await new Promise(r=>s.close(r));return p;};
(async()=>{
 // Read tracked source only. NEVER copy ignored configs, identity data, sessions or workouts from the checkout.
 for(const file of execFileSync('git',['ls-files','-z','--','1-Framework','user-management','workout-tracker'],{cwd:repo}).toString().split('\0').filter(Boolean)){
  if(/(?:^|\/)(?:storage|data)\//.test(file)||/\/config(?:\.local)?\.php$/.test(file))continue;
  const from=path.join(repo,file),to=path.join(site,file);if(!fs.lstatSync(from).isFile())continue;
  fs.mkdirSync(path.dirname(to),{recursive:true});fs.copyFileSync(from,to);
 }
 const sessions=path.join(tmp,'sessions'),identity=path.join(site,'user-management/data'),storage=path.join(site,'workout-tracker/storage');
 for(const d of [sessions,identity,storage])fs.mkdirSync(d,{recursive:true,mode:0o700});
 // Local HTTP PHP harness simulates the web server's trusted HTTPS flag, never trusts forwarded headers.
 fs.writeFileSync(path.join(site,'user-management/config.local.php'),"<?php return ['secure_cookie'=>false];\n");
 const shared='synthetic-shared-key-1234',personal='synthetic-personal-key-9876',password=crypto.randomBytes(20).toString('hex');
 fs.writeFileSync(path.join(site,'workout-tracker/config.local.php'),"<?php return ['shared_enabled'=>true,'provider'=>'openai','model'=>'synthetic-model','api_key'=>'"+shared+"'];\n");
 const seed=path.join(tmp,'seed.php');
 fs.writeFileSync(seed,`<?php
 require $argv[1].'/1-Framework/bootstrap.php';
 $users=[];$roles=['member'=>['user','member',false],'other'=>['user','member',false],'viewer'=>['user','viewer',false],'projectadmin'=>['admin','admin',false],'central'=>['super_admin','super_admin',true]];
 foreach($roles as $name=>[$role,$project,$central]){$id='fixture-'.$name;$users[$id]=['id'=>$id,'username'=>$name,'name'=>$name,'email'=>'','active'=>true,'version'=>1,'mustChangePassword'=>false,'hash'=>password_hash($argv[2],PASSWORD_DEFAULT),'role'=>$role,'allProjects'=>$central,'directoryAdmin'=>$central,'admin'=>$central,'demo'=>false,'projects'=>['workout-tracker'=>$project]];}
 \\Jasr\\Framework\\JsonStore::update($argv[1].'/user-management/data/directory.json',fn()=>['users'=>$users,'projects'=>['workout-tracker'=>['id'=>'workout-tracker','name'=>'Workout Tracker','path'=>'/workout-tracker/']]]);
 `);
 execFileSync('php',[seed,site,password]);
 const router=path.join(tmp,'router.php');
 fs.writeFileSync(router,`<?php
 // This file exists only in a disposable temporary test harness, not the repository or deployment.
 $_SERVER['HTTPS']=isset($_GET['plain'])?'off':'on';
 $p=parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH);
 if($p==='/__fixture_login'){
   require ${JSON.stringify(path.join(site,'user-management/bootstrap.php'))};
   $auth=jasr_users_auth();
   if($_SERVER['REQUEST_METHOD']!=='POST'||!$auth->login($_POST['user']??'',$_POST['password']??'')){http_response_code(401);exit;}
   header('Content-Type: application/json');echo json_encode(['csrf'=>$auth->csrf()]);exit;
 }
 if($p==='/workout-tracker/index.php'){require ${JSON.stringify(path.join(site,'workout-tracker/index.php'))};exit;}
 http_response_code(404);
 `);
 const p=await port(),base='http://127.0.0.1:'+p,api=base+'/workout-tracker/index.php?api=1';
 child=spawn('php',['-d','session.save_path='+sessions,'-d','disable_functions=curl_init,curl_exec','-S','127.0.0.1:'+p,'-t',site,router],{cwd:site,env:{...process.env,WORKOUT_AI_MASTER_KEY:crypto.randomBytes(32).toString('base64')}});
 let logs='';child.stderr.on('data',b=>{logs+=b;});
 const req=(url,cookie,form,headers={})=>fetch(url,{redirect:'manual',headers:{...(cookie?{Cookie:cookie}:{}),...(form?{'Content-Type':'application/x-www-form-urlencoded'}:{}),...headers},...(form?{method:'POST',body:new URLSearchParams(form)}:{})});
 try{
  let started=false;for(let i=0;i<80;i++){try{await req(base);started=true;break;}catch{await new Promise(r=>setTimeout(r,100));}}assert.ok(started,'PHP server started');
  assert.equal((await req(api)).status,401);
  const login=async user=>{const response=await req(base+'/__fixture_login',null,{user,password});assert.equal(response.status,200,await response.clone().text());const cookie=response.headers.getSetCookie().filter(s=>s.startsWith('JASR_IDENTITY=')).at(-1);assert.ok(cookie);return cookie.split(';')[0];};
  const cookies={};for(const name of ['member','other','viewer','projectadmin','central'])cookies[name]=await login(name);
  const state=async name=>{const response=await req(api,cookies[name]);assert.equal(response.status,200,await response.clone().text());const raw=await response.text();assert.ok(!raw.includes(shared)&&!raw.includes(personal));return JSON.parse(raw);};
  const a=await state('member'),b=await state('other'),v=await state('viewer'),pa=await state('projectadmin'),admin=await state('central');
  assert.notEqual(a.account_scope,b.account_scope);assert.equal(a.ai.available,false);assert.equal(pa.ai.admin,false);assert.equal(admin.ai.admin,true);
  const post=(name,s,action,input,extra={},url=api,headers={})=>req(url,cookies[name],{csrf:s.csrf,account_scope:s.account_scope,action,ai_input:JSON.stringify(input),...extra},headers);
  assert.equal((await post('viewer',v,'ai_settings',{action:'disable',revision:0})).status,403);
  assert.equal((await post('member',a,'ai_settings',{action:'disable',revision:0},{csrf:b.csrf})).status,403);
  assert.equal((await post('member',a,'ai_settings',{action:'disable',revision:0},{account_scope:b.account_scope})).status,409);
  assert.equal((await post('member',a,'ai_settings',{action:'save_key',revision:0,provider:'openai',key:personal},{},api+'&plain=1',{'X-Forwarded-Proto':'https'})).status,403);
  const request=await post('member',a,'ai_shared',{action:'request',revision:0,provider:'openai',model:'synthetic-model'});assert.equal(request.status,200,await request.clone().text());const grant=(await request.json()).ai.shared_grant;assert.equal(grant.status,'pending');
  const select={action:'select_shared',revision:0,provider:'openai',model:'synthetic-model'};
  assert.equal((await post('member',a,'ai_settings',select)).status,403);
  const approve={action:'approve',id:grant.id,revision:grant.revision};
  assert.equal((await post('projectadmin',pa,'ai_shared',approve)).status,403);
  assert.equal((await post('other',b,'ai_shared',approve)).status,403);
  assert.equal((await post('central',admin,'ai_shared',approve)).status,200);
  assert.equal((await post('member',a,'ai_settings',select)).status,200);
  const selected=await state('member');assert.equal(selected.ai.available,true);assert.equal((await state('other')).ai.shared_grant,null);
  const saved=await post('member',selected,'save',{}, {exercise:'bike',date:'2026-12-17',duration_minutes:'30',notes:'fixture-private-note'});assert.equal(saved.status,201,await saved.text());
  const ctx={consent:true,revision:selected.ai.revision,selection:selected.ai.selection,today:'2026-12-18',question:''};
  const preview=await post('member',selected,'ai_coach_preview',ctx);assert.equal(preview.status,200,await preview.clone().text());assert.ok(!(await preview.text()).includes('fixture-private-note'));
  assert.equal((await post('central',admin,'ai_shared',{action:'revoke',id:grant.id,revision:grant.revision+1})).status,200);
  assert.equal((await state('member')).ai.available,false);
  assert.equal((await post('member',selected,'ai_test',ctx)).status,403);
  for(const action of ['parse','parse_ai'])assert.equal((await post('member',selected,action,{}, {note:'bike 15 minutes',today:'2026-12-18',ai_context:JSON.stringify(ctx)})).status,403);
  const personalSaved=await post('member',selected,'ai_settings',{action:'save_key',revision:selected.ai.revision,provider:'openai',key:personal});assert.equal(personalSaved.status,200,await personalSaved.clone().text());assert.ok(!(await personalSaved.text()).includes(personal));
  const current=await state('member');assert.equal(current.ai.providers.openai.last_four,'9876');assert.equal((await state('other')).ai.providers.openai.configured,false);
  const vault=fs.readFileSync(path.join(storage,crypto.createHash('sha256').update('fixture-member').digest('hex')+'.ai-credentials.json'),'utf8');assert.ok(!vault.includes(personal));
  const json=await post('member',current,'export_json',{});assert.equal(json.status,200);const document=await json.text();assert.ok(document.includes('fixture-private-note')&&!document.includes(personal)&&!document.includes(shared)&&!document.includes('ai-credentials'));
  const backup=await post('member',current,'export_backup',{});assert.equal(backup.status,200);const zip=path.join(tmp,'portable.zip');fs.writeFileSync(zip,Buffer.from(await backup.arrayBuffer()));
  const list=execFileSync('python3',['-c','import zipfile,sys; print("\\n".join(zipfile.ZipFile(sys.argv[1]).namelist()))',zip],{encoding:'utf8'});assert.doesNotMatch(list,/ai[-.]|config\.local|approval/i);assert.match(list,/json/);
  assert.equal((await post('member',current,'parse_local',{}, {note:'bike 15 minutes',today:'2026-12-18'})).status,200);
  assert.equal((await state('other')).entries.length,0);
  console.log('Release HTTP: real central member/viewer/admin gates, CSRF/scope, shared approval and revocation, HTTPS, encrypted storage, private exports, free parser passed.');
 }catch(e){console.error(logs);throw e;}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{child?.kill();fs.rmSync(tmp,{recursive:true,force:true});});
