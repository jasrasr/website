/* File Name: release-host-smoke.cjs
Author: Jason Lamb (with help from ChatGPT)
Description: Actual isolated Apache HTTP denial checks using tracked .htaccess and harmless fixtures.
Revision: 1.0.0 | Created/modified 2026-12-18 */
'use strict';
const assert=require('node:assert/strict'),{spawn}=require('node:child_process'),net=require('node:net'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'workout-release-apache-')),site=path.join(tmp,'site'),app=path.join(site,'workout-tracker'),source=path.resolve(__dirname,'..');
let child;
(async()=>{
 fs.chmodSync(tmp,0o755);fs.mkdirSync(path.join(app,'storage','photos'),{recursive:true,mode:0o755});
 fs.copyFileSync(path.join(source,'.htaccess'),path.join(app,'.htaccess'));
 fs.copyFileSync(path.join(source,'storage','.htaccess'),path.join(app,'storage','.htaccess'));
 const canary='synthetic release fixture, not real credentials or workout information';
 const denied=['config.local.php','config.local.php.bak','config.local.php~','.config.local.php.swp','CONFIG.LOCAL.php','config.local.example.php','storage/fixture.json','storage/fixture.ai-credentials.json','storage/ai-shared-access.json','storage/photos/fixture.png'];
 for(const file of [...denied,'public.txt'])fs.writeFileSync(path.join(app,file),canary);
 const probe=net.createServer();await new Promise(r=>probe.listen(0,'127.0.0.1',r));const port=probe.address().port;await new Promise(r=>probe.close(r));
 const conf=path.join(tmp,'httpd.conf'),user=process.getuid()===0?'www-data':'#'+process.getuid(),group=process.getuid()===0?'www-data':'#'+process.getgid();
 fs.writeFileSync(conf,`ServerRoot "${tmp}"
 ServerName localhost
 Listen 127.0.0.1:${port}
 PidFile "${tmp}/httpd.pid"
 ErrorLog "${tmp}/error.log"
 LoadModule mpm_event_module /usr/lib/apache2/modules/mod_mpm_event.so
 LoadModule authz_core_module /usr/lib/apache2/modules/mod_authz_core.so
 User ${user}
 Group ${group}
 DocumentRoot "${site}"
 <Directory "/">
  Require all denied
  AllowOverride None
 </Directory>
 <Directory "${site}">
  Require all granted
  AllowOverride All
  Options -Indexes
 </Directory>
 `);
 child=spawn('apache2',['-f',conf,'-DFOREGROUND'],{cwd:tmp});let logs='';child.stderr.on('data',b=>{logs+=b;});
 const base='http://127.0.0.1:'+port+'/workout-tracker/';
 try{
  let ready=false;for(let i=0;i<80;i++){try{const r=await fetch(base+'public.txt');assert.equal(r.status,200);assert.equal(await r.text(),canary);ready=true;break;}catch{await new Promise(r=>setTimeout(r,100));}}assert.ok(ready,'Actual Apache public canary reachable');
  for(const file of denied){const r=await fetch(base+file);assert.equal(r.status,403,file);assert.ok(!(await r.text()).includes(canary),'No private content returned');}
  console.log('Release Apache: config backups/templates and runtime storage/photo/AI canaries denied; public control reachable.');
 }catch(e){console.error(logs);if(fs.existsSync(path.join(tmp,'error.log')))console.error(fs.readFileSync(path.join(tmp,'error.log'),'utf8'));throw e;}
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>{child?.kill();fs.rmSync(tmp,{recursive:true,force:true});});
