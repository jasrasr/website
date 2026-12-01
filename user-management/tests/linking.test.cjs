// Account-linking pilot: isolated deployment, real HTTP requests, exact budget-byte checks.
const {test,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawn,execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..'),temp=fs.mkdtempSync(path.join(fs.realpathSync.native(os.tmpdir()),'jasr-linking-'));
for(const name of ['1-Framework','user-management','finances'])fs.cpSync(path.join(root,name),path.join(temp,name),{recursive:true});
for(const name of ['user-management','finances']){
  const dir=path.join(temp,name,'data');
  for(const file of fs.readdirSync(dir))if(file!=='.htaccess')fs.rmSync(path.join(dir,file),{recursive:true,force:true});
}
fs.writeFileSync(path.join(temp,'user-management/config.local.php'),"<?php return ['secure_cookie'=>false];");
fs.cpSync(path.join(root,'debt-payoff'),path.join(temp,'debt-payoff'),{
  recursive:true,filter:source=>source!==path.join(root,'debt-payoff','data')
});
const adminPassword='test-admin-secret-2026',userPassword='test-member-secret-2026';
execFileSync('php',[path.join(temp,'user-management/setup.php'),'admin','Administrator'],{input:adminPassword+'\n'});
const configPath=path.join(temp,'finances/config.private.php');
function config(mode='legacy',extra=''){
  fs.writeFileSync(configPath,`<?php return ['authentication'=>'${mode}','users'=>['old-jason'=>['password'=>'legacy-jason-password'],'old-hannah'=>['password'=>'legacy-hannah-password'],'missing'=>['password'=>'legacy-missing-password'],'broken'=>['password'=>'legacy-broken-password']${extra}]];`);
}
config();
const budgetDir=path.join(temp,'finances/data'),linkDir=path.join(budgetDir,'identity');
const jasonPath=path.join(budgetDir,'old-jason.json'),hannahPath=path.join(budgetDir,'old-hannah.json');
const jasonBytes='{\n "income":{"hourlyRate":37.5,"legacyPayroll":{"provider":"preserve","tags":["old"]}}, "expenses":[{"id":"existing-123","name":"Existing expense","amount":140}], "legacyExtra":"preserve me"\n}\n';
const hannahBytes='{"income":{"hourlyRate":42},"expenses":[],"marker":"Hannah private"}\n';
fs.writeFileSync(jasonPath,jasonBytes);fs.writeFileSync(hannahPath,hannahBytes);
fs.writeFileSync(path.join(budgetDir,'broken.json'),'{invalid');
fs.writeFileSync(path.join(budgetDir,'orphan.json'),'{"income":{},"expenses":[]}');
const sessions=path.join(temp,'sessions');fs.mkdirSync(sessions);
// This suite rewrites PHP config between requests (legacy/shared/rollback).
// Disable opcode caching in this disposable server so it always reads the current fixture.
const server=spawn('php',['-d','opcache.enable=0','-d',`session.save_path=${sessions}`,'-S','127.0.0.1:18770','-t',temp],{stdio:['ignore','pipe','pipe']});
let logs='';server.stderr.on('data',d=>logs+=d);
after(()=>{server.kill();fs.rmSync(temp,{recursive:true,force:true});});
const base='http://127.0.0.1:18770',portal='/user-management/',linkPage=portal+'links.php';
class Browser{
 cookie='';csrf='';nonce='';cookies=new Map();
 async request(url=portal,values=null,json=false){
  const headers={Cookie:this.cookie};const options={signal:AbortSignal.timeout(5000),headers,redirect:'manual'};
  if(values){options.method='POST';headers['Content-Type']=json?'application/json':'application/x-www-form-urlencoded';
    if(json){headers['X-CSRF-Token']=this.csrf;options.body=JSON.stringify(values);}
    else options.body=new URLSearchParams({csrf:this.csrf,...values});}
  const r=await fetch(base+url,options);const c=r.headers.get('set-cookie');if(c){const pair=c.split(';')[0];this.cookies.set(pair.split('=')[0],pair);this.cookie=[...this.cookies.values()].join('; ');}
  const html=await r.text();this.csrf=html.match(/name="csrf" value="([a-f0-9]+)"/)?.[1]||this.csrf;
  this.nonce=html.match(/name="nonce" value="([a-f0-9]+)"/)?.[1]||this.nonce;
  return {status:r.status,html,headers:r.headers};
 }
 async adminPost(values){const r=await this.request(portal,values);await this.request(portal);return r;}
 async login(username,password=userPassword){await this.request();return this.adminPost({action:'login',username,password});}
 async preview(legacy,id,role='member'){return this.request(linkPage,{action:'preview',project:'finances',legacy_id:legacy,target_id:id,reviewed_role:role});}
 async apply(extra={}){return this.request(linkPage,{action:'apply',project:'finances',nonce:this.nonce,confirm:'yes',...extra});}
}
function state(){return JSON.parse(fs.readFileSync(path.join(temp,'user-management/data/directory.json'),'utf8')).records;}
function id(username){return Object.values(state().users).find(u=>u.username===username).id;}
function mappings(){return state().accountLinks.finances;}
function sameBudgets(){assert.equal(fs.readFileSync(jasonPath,'utf8'),jasonBytes);assert.equal(fs.readFileSync(hannahPath,'utf8'),hannahBytes);}
test('preview, stale rejection, explicit mapping, existing-data access, isolation and rollback',async()=>{
 let ready=false;for(let i=0;i<80;i++){try{await fetch(base+portal);ready=true;break;}catch{await new Promise(r=>setTimeout(r,100));}}assert.ok(ready,logs);
 const admin=new Browser();assert.equal((await admin.login('admin',adminPassword)).status,303);
 assert.equal((await admin.adminPost({action:'save-project',project:'finances',name:'Finances',path:'/finances/'})).status,303);
 for(const username of ['new-jason','new-hannah','unlinked','no-access']){
   assert.equal((await admin.adminPost({action:'create-user',username,name:username,password:userPassword})).status,303);
   if(username!=='no-access' && username!=='new-jason')assert.equal((await admin.adminPost({action:'grant',id:id(username),project:'finances',role:username==='new-hannah'?'viewer':'member'})).status,303);
 }
 const jason=new Browser(),hannah=new Browser(),unlinked=new Browser();
 for(const [browser,username] of [[jason,'new-jason'],[hannah,'new-hannah'],[unlinked,'unlinked']]){
   await browser.login(username);
   assert.equal((await browser.adminPost({action:'change-password',current_password:userPassword,password:userPassword+'-changed',confirm_password:userPassword+'-changed'})).status,303);
   assert.equal((await browser.login(username,userPassword+'-changed')).status,303);
 }
 assert.equal((await jason.request(linkPage)).status,403);
 assert.equal((await jason.preview('old-jason',id('new-jason'))).status,403);
 assert.equal((await new Browser().request(linkPage)).status,303);
 let report=await admin.request(linkPage);assert.equal(report.status,200);assert.match(report.html,/Not linked/);assert.match(report.html,/Blocked/);assert.match(report.html,/unconfigured file/);
 assert.equal(fs.existsSync(linkDir),false);sameBudgets();
 assert.equal((await admin.preview('missing',id('new-jason'))).status,400);
 assert.equal((await admin.preview('broken',id('new-jason'))).status,400);
 assert.equal((await admin.preview('../escape',id('new-jason'))).status,400);
 assert.equal((await admin.preview('old-jason',id('no-access'),'')).status,400);
 assert.equal((await admin.preview('old-jason',id('no-access'),'admin')).status,400);
 assert.equal((await admin.preview('old-jason',id('no-access'),'viewer')).status,200);
 assert.equal(state().users[id('no-access')].projects.finances,undefined);
 // Names whose sanitization collides are rejected.
 config('legacy',",'a.b'=>['password'=>'collision-test-password'],'a@b'=>['password'=>'collision-test-password']");
 fs.writeFileSync(path.join(budgetDir,'a_b.json'),'{"income":{},"expenses":[]}');
 assert.equal((await admin.preview('a.b',id('new-jason'))).status,400);config();fs.unlinkSync(path.join(budgetDir,'a_b.json'));
 assert.equal((await admin.preview('old-jason',id('new-jason'))).status,200);
 assert.equal(fs.existsSync(linkDir),false);sameBudgets();
 assert.equal((await admin.apply({csrf:'invalid'})).status,403);assert.equal(fs.existsSync(linkDir),false);
 fs.appendFileSync(jasonPath,' ');
 assert.equal((await admin.apply()).status,400);assert.equal(fs.existsSync(path.join(linkDir,'links.json')),false);
 fs.writeFileSync(jasonPath,jasonBytes);
 assert.equal((await admin.apply()).status,400); // consumed preview cannot be replayed
 assert.equal((await admin.preview('old-jason',id('new-jason'))).status,200);
 const previewNonce=admin.nonce;
 const directoryBeforeLink=state();
 assert.equal((await admin.apply()).status,303);sameBudgets();
 assert.equal(state().users[id('new-jason')].projects.finances,'member');
 assert.equal(state().users[id('new-jason')].role,'user');
 await jason.login('new-jason',userPassword+'-changed');
 let links=mappings();assert.equal(links.links[id('new-jason')].legacyId,'old-jason');assert.equal(links.history.length,1);
 const backups=fs.readdirSync(linkDir).filter(n=>/^backup-.*\.json$/.test(n));assert.equal(backups.length,1);
 const backup=JSON.parse(fs.readFileSync(path.join(linkDir,backups[0]))).records;
 assert.deepEqual(backup.previousDirectory,directoryBeforeLink);
 assert.equal(backup.snapshot.budget,jasonBytes);assert.equal(backup.snapshot.legacyAccount.password,'legacy-jason-password');
 assert.equal((await admin.apply({nonce:previewNonce})).status,400);
 assert.equal((await admin.preview('old-jason',id('new-hannah'))).status,400);
 assert.equal((await admin.preview('old-hannah',id('new-jason'))).status,400);
 // An unrelated mapping change invalidates other outstanding previews.
 const otherAdmin=new Browser();await otherAdmin.login('admin',adminPassword);
 await admin.preview('old-hannah',id('new-hannah'));
 await otherAdmin.preview('old-hannah',id('new-hannah'));
 const hannahVersion=state().users[id('new-hannah')].version;
 assert.equal((await otherAdmin.apply()).status,303);
 assert.equal(state().users[id('new-hannah')].version,hannahVersion+1);
 assert.match((await hannah.request()).html,/<h2>Sign in<\/h2>/);
 await hannah.login('new-hannah',userPassword+'-changed');
 assert.equal((await admin.apply()).status,400);sameBudgets();
 assert.equal(mappings().links[id('new-hannah')].role,'viewer');
 assert.equal(state().users[id('new-hannah')].projects.finances,'viewer');
 report=await admin.request(linkPage);assert.match(report.html,/Linked/);assert.doesNotMatch(report.html,/legacy-jason-password|Hannah private|Existing expense/);
 // Legacy login remains intact before the explicit mode switch.
 const legacy=new Browser();await legacy.request('/finances/');
 assert.equal((await legacy.request('/finances/',{action:'login',username:'old-jason',password:'legacy-jason-password'})).status,302);
 assert.equal((await legacy.request('/finances/?api=budget')).status,200);sameBudgets();
 config('shared');
 assert.equal((await legacy.request('/finances/?api=budget')).status,401); // No legacy-session bypass.
 assert.equal((await unlinked.request('/finances/?api=budget')).status,403);
 assert.equal((await admin.request('/finances/?api=budget')).status,403); // Site admin isn't automatically an owner.
 let response=await jason.request('/finances/?api=budget');assert.equal(response.status,200);
 assert.deepEqual(JSON.parse(response.html).budget,JSON.parse(jasonBytes));assert.equal(JSON.parse(response.html).username,'old-jason');
 response=await hannah.request('/finances/?api=budget&username=old-jason');assert.equal(response.status,200);
 assert.equal(JSON.parse(response.html).budget.marker,'Hannah private');sameBudgets();
 const updated={income:{hourlyRate:55},expenses:[{id:'existing-123',name:'Updated safely',amount:140}]};
 assert.equal((await hannah.request('/finances/?api=budget',updated,true)).status,403);
 const csrf=jason.csrf;jason.csrf='bad';assert.equal((await jason.request('/finances/?api=budget',updated,true)).status,403);jason.csrf=csrf;sameBudgets();
 assert.equal((await jason.request('/finances/?api=budget',updated,true)).status,200);
 assert.equal(JSON.parse(fs.readFileSync(jasonPath)).income.hourlyRate,55);assert.equal(fs.readFileSync(hannahPath,'utf8'),hannahBytes);
 assert.equal(JSON.parse(fs.readFileSync(jasonPath)).legacyExtra,'preserve me');
 assert.deepEqual(JSON.parse(fs.readFileSync(jasonPath)).income.legacyPayroll,{provider:'preserve',tags:['old']});
 assert.equal((await jason.request('/finances/?api=budget',{income:{hourlyRate:55},expenses:[]},true)).status,200);
 assert.deepEqual(JSON.parse(fs.readFileSync(jasonPath)).expenses,[]);
 assert.deepEqual(JSON.parse(fs.readFileSync(jasonPath)).income.legacyPayroll,{provider:'preserve',tags:['old']});
 assert.equal(fs.existsSync(path.join(budgetDir,'new-jason.json')),false);
 // Loss/corruption never produces an empty replacement budget.
 const saved=fs.readFileSync(jasonPath,'utf8');fs.unlinkSync(jasonPath);
 assert.equal((await jason.request('/finances/?api=budget')).status,503);assert.equal(fs.existsSync(jasonPath),false);
 fs.writeFileSync(jasonPath,'invalid');assert.equal((await jason.request('/finances/?api=budget',updated,true)).status,503);
 assert.equal(fs.readFileSync(jasonPath,'utf8'),'invalid');fs.writeFileSync(jasonPath,saved);
 assert.equal((await admin.adminPost({action:'save-user',id:id('new-jason')})).status,303);
 assert.equal((await jason.request('/finances/?api=budget')).status,401);
 // Rollback changes login mode only: old account reads the latest budget, not its snapshot.
 config('legacy');assert.equal((await legacy.request('/finances/?api=budget')).status,200);
 assert.equal(JSON.parse((await legacy.request('/finances/?api=budget')).html).budget.income.hourlyRate,55);
 const ignored=execFileSync('git',['check-ignore','finances/config.private.php','finances/data/identity/links.json','finances/data/identity/backup-test.json','finances/data/old-jason.json.lock'],{cwd:root,encoding:'utf8'});
 assert.equal(ignored.trim().split('\n').length,4);
 assert.doesNotMatch(logs,/PHP Warning|Fatal error|Uncaught/);
});

test('adapter permissions cap global roles, reject stale permissions, and commit access atomically',()=>{
 const script=path.join(temp,'permission-check.php');
 fs.writeFileSync(script,`<?php
 require __DIR__ . '/user-management/bootstrap.php';
 use Jasr\\Users\\{Directory,AccountLinks,AccountLinkAdapter};
 final class PermissionAdapter implements AccountLinkAdapter {
   public ?string $role = 'viewer';
   public bool $blocked = false;
   public function project(): string { return 'test'; }
   public function storage(): string { return __DIR__ . ($this->blocked ? '/blocked/child' : '/permission-backups'); }
   public function inventory(): array { return []; }
   public function sourceRole(array $snapshot): ?string { return $this->role; }
   public function supportedRoles(): array { return ['viewer','member']; }
   public function withSnapshot(string $id, callable $callback): mixed { return $callback(['id'=>$id,'role'=>$this->role]); }
 }
 function check(bool $ok): void { if (!$ok) throw new RuntimeException('Permission assertion failed'); }
 function rejected(callable $f): void { try { $f(); } catch (InvalidArgumentException $e) { return; } throw new RuntimeException('Expected rejection'); }
 mkdir(__DIR__ . '/permission-directory');
 $d = new Directory(__DIR__ . '/permission-directory');
 $d->setup('owner','Owner','a-unique-owner-secret');
 $owner = array_values($d->read()['users'])[0]; $id = $owner['id']; $v = $owner['version'];
 $d->administer($id,$v,'save-project',['project'=>'test','name'=>'Test','path'=>'/test/']);
 $adapter = new PermissionAdapter(); $links = new AccountLinks($d,$adapter);
 $preview = $links->preview($id,$v,'old-owner',$id,'member');
 check($preview['sourceRole'] === 'viewer' && $preview['effectiveRole'] === 'viewer');
 $adapter->role = 'member'; rejected(fn()=>$links->apply($id,$v,$preview));
 check(!isset($d->read()['accountLinks']));
 $adapter->role = 'viewer'; $links->apply($id,$v,$links->preview($id,$v,'old-owner',$id,'member'));
 check($links->can($id,'viewer') && !$links->can($id,'member'));
 check($d->read()['users'][$id]['allProjects']);
 $v = $d->read()['users'][$id]['version'];
 $adapter->role = 'member'; check(!$links->can($id,'member')); // Source increases cannot raise the stored ceiling.
 $d->administer($id,$v,'create-user',['username'=>'target','name'=>'Target','password'=>'a-unique-target-secret']);
 $target = array_values(array_filter($d->read()['users'],fn($u)=>$u['username']==='target'))[0]['id'];
 $adapter->role = 'unexpected'; rejected(fn()=>$links->preview($id,$v,'other',$target,'member'));
 $adapter->role = null; rejected(fn()=>$links->preview($id,$v,'other',$target));
 $preview = $links->preview($id,$v,'other',$target,'viewer');
 file_put_contents(__DIR__ . '/blocked','file'); $adapter->blocked = true;
 try { $links->apply($id,$v,$preview); throw new LogicException('Expected backup failure'); } catch (RuntimeException $e) {}
 check(!isset($d->read()['users'][$target]['projects']['test']) && !isset($links->records()['links'][$target]));
 $adapter->blocked = false; $links->apply($id,$v,$links->preview($id,$v,'other',$target,'viewer'));
 check($d->read()['users'][$target]['projects']['test'] === 'viewer');
 `);
 execFileSync('php',['-d','display_errors=0',script],{stdio:['ignore','pipe','pipe']});
});

test('Debt Payoff tile launches the administrator-linked plan through shared sign-in',async()=>{
 const page='/debt-payoff/';
 const admin=new Browser();
 assert.equal((await admin.login('admin',adminPassword)).status,303);
 assert.equal((await admin.adminPost({action:'save-project',project:'debt-payoff',name:'Debt Payoff',path:page})).status,303);
 const portalPage=await admin.request();
 assert.match(portalPage.html,/href="\/debt-payoff\/\?shared=1"/);
 const launch=page+'?shared=1';
 const missing=await admin.request(launch);
 assert.equal(missing.status,403);
 assert.match(missing.html,/link your existing Debt Payoff plan/);
 const legacy=new Browser();
 const registered=await legacy.request(page,{action:'register',username:'old-owner',password:'local-demo-only'});
 assert.equal(registered.status,302,logs);
 const plan=path.join(temp,'debt-payoff/data/users/old-owner.json');
 const original=fs.readFileSync(plan,'utf8');
 const linking=portal+'links.php?project=debt-payoff';
 const listing=await admin.request(linking);
 assert.equal(listing.status,200);
 assert.match(listing.html,/The sample account cannot be linked/);
 const preview=await admin.request(linking,{action:'preview',project:'debt-payoff',legacy_id:'old-owner',target_id:id('admin')});
 assert.equal(preview.status,200,preview.html);
 assert.match(preview.html,/Confirm this mapping/);
 const applied=await admin.request(linking,{action:'apply',project:'debt-payoff',nonce:admin.nonce,confirm:'yes'});
 assert.equal(applied.status,303,applied.html);
 assert.equal(applied.headers.get('location'),linking);
 assert.equal(fs.readFileSync(plan,'utf8'),original);
 assert.equal((await legacy.request(page)).status,303);
 assert.equal((await admin.login('admin',adminPassword)).status,303);
 const opened=await admin.request(launch);
 assert.equal(opened.status,200,opened.html);
 assert.match(opened.html,/old-owner \(My Data\)/);
 assert.doesNotMatch(opened.html,/<h2>Login<\/h2>/);
 const invalid=await admin.request(page,{action:'save_strategy',csrf:'bad'});
 assert.equal(invalid.status,403);
 assert.equal((await admin.request(page,{action:'save_strategy',strategy_extra_budget:'125'})).status,200);
 assert.equal(JSON.parse(fs.readFileSync(plan,'utf8')).profile.strategy_extra_budget,125);
 assert.equal((await admin.request(page,{action:'logout'})).status,303);
 assert.equal((await admin.request(launch)).status,303);
});