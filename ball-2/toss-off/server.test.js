'use strict';
const { test } = require('node:test');
const { once } = require('node:events');
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const net = require('node:net');
const WebSocket = require('ws');
async function freePort() {
  const server = net.createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address();
  await new Promise(resolve => server.close(resolve));
  return port;
}
test('real scoreboard and sensor receiver: practice, live confirmation, CSRF check', { timeout: 8000 }, async t => {
  const ui = await freePort(), sensor = await freePort();
  const origin = 'http://127.0.0.1:' + ui;
  // Advertise a deterministic Windows Wi-Fi address; connect to the real listener via loopback.
  const entry = `require('node:os').networkInterfaces = () => ({'Wi-Fi': [{address:'192.168.0.202', internal:false}]}); require('./server');`;
  const p = spawn(process.execPath, ['-e', entry], { cwd: __dirname,
    env: { ...process.env, SCORE_PORT: ui, BALL2_PORT: sensor, BALL2_LAN: '1' } });
  t.after(() => p.kill());
  p.stdout.setEncoding('utf8');
  let output = '';
  const address = await new Promise((resolve, reject) => {
    p.once('exit', code => reject(new Error('server exited: ' + code)));
    p.stdout.on('data', line => {
      output += line;
      const match = output.match(/^Sensor Lab address \[Wireless \(Wi-Fi\)\]: (ws:\/\/[^\s]+)$/m);
      if (match && output.includes('Scoreboard: ')) resolve(match[1]);
    });
  });
  const printed = new URL(address);
  assert.match(printed.pathname, /^\/[0-9a-f]{32}$/);
  assert.equal(printed.port, String(sensor));
  assert.equal(printed.hostname, '192.168.0.202');
  printed.hostname = '127.0.0.1';
  const api = async (path, post = false, data = {}) => {
    const r = await fetch(origin + path, post ? { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(data) } : {});
    assert.equal(r.status, 200);
    return r.json();
  };
  const html = await (await fetch(origin)).text();
  const { version } = require('./package.json'), lock = require('./package-lock.json');
  assert.match(html, /Toss Count/);
  assert.match(html, /id="buildRevision"/);
  assert.match(output, new RegExp('Toss Count v' + version.replaceAll('.', '[.]')));
  assert.equal(lock.version, version);
  assert.equal(lock.packages[''].version, version);
  assert.equal((await api('/state')).version, version);
  assert.equal((await fetch(origin + '/reset', { method: 'POST', headers: { Origin: 'http://other.test' } })).status, 403);
  await api('/practice', true);
  assert.equal((await api('/record', true, {player:1,outcome:'catch',height:2})).players[1].streak, 1);
  await api('/reset', true);
  await api('/start', true, {autoCatch:false});
  const ws = new WebSocket(printed);
  t.after(() => ws.terminate());
  await once(ws, 'open');
  ws.send('not JSON');
  for (const ballId of ['blue','red','blue','extra']) ws.send(JSON.stringify({ eventType:'toss', ballId, time:1 }));
  let answer;
  for (let n = 0; n < 40; n++) {
    answer = await api('/state');
    if (answer.players.every(p => p.pending)) break;
    await new Promise(resolve => setTimeout(resolve, 25));
  }
  assert.deepEqual(answer.players.map(p=>[p.id,p.streak,p.pending]), [['blue',0,true],['red',0,true]]);
  assert.equal((await api('/record',true,{player:0,outcome:'catch',height:2})).players[0].streak,1);
  assert.equal((await api('/record',true,{player:1,outcome:'drop'})).phase,'finished');


  // Use the same receiver and state endpoint as the scoreboard, with two interleaved balls.
  await api('/start', true, { mode:'together', min:0 });
  for (const ballId of ['blue','red','blue']) {
    for (let i=0; i<12; i++) ws.send(JSON.stringify({eventType:'toss',ballId,time:1+i*0.015}));
    const rows = [[1,'GeneralMotion',1],[1.1,'FreeFalling',0],[1.2,'FreeFalling',0],
      [1.3,'FreeFalling',0],[1.4,'FreeFalling',0],[1.5,'GeneralMotion',4],
      [1.6,'GeneralMotion',1],[1.65,'GeneralMotion',1]];
    ws.send(JSON.stringify({eventType:'stream',ballId,time:1.65,modes:rows.map(r=>r[1]),
      samples:rows.map(([timestamp,,g])=>({timestamp,accel:[g*9.80665,0,0]}))}));
  }
  for (let n = 0; n < 40; n++) {
    answer = await api('/state');
    if (answer.measured === 2) break;
    await new Promise(resolve => setTimeout(resolve, 25));
  }
  assert.deepEqual(answer.players.map(p=>[p.id,p.streak,p.attempts,p.pending]), [['blue',1,1,false],['red',1,1,false]]);
  assert.ok(answer.height > 1.28);
  const banked = await api('/done', true, {player:null});
  assert.equal(banked.result.kind, 'done');
  assert.equal(banked.height, answer.height);
  assert.ok(banked.players.every(player=>player.done));
});

test('testing mode reuses the printed key across actual server restarts', { timeout: 8000 }, async t => {
  const { mkdtempSync, rmSync } = require('node:fs');
  const directory=mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'toss-restart-'));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const scorePort=await freePort();
  const streamPort=await freePort();
  const start=async keep=>{
    const entry=`require('node:os').networkInterfaces=()=>({'Wi-Fi':[{address:'192.168.0.202'}]});require('./server');`;
    const p=spawn(process.execPath,['-e',entry],{cwd:__dirname,env:{...process.env,LOCALAPPDATA:directory,
      BALL2_LAN:'1',BALL2_KEEP_TEST_KEY:keep?'1':'0',BALL2_PORT:streamPort,SCORE_PORT:scorePort}});
    try {
      return await new Promise((resolve,reject)=>{
        let output='';
        p.once('error',reject);p.once('exit',code=>reject(new Error('Server exited: '+code)));
        p.stdout.on('data',chunk=>{
          output+=chunk;
          const m=output.match(/^Sensor Lab address \[Wireless \(Wi-Fi\)\]: (ws:\/\/[^\s]+)$/m);
          if(m&&output.includes('Scoreboard: ')&&(!keep||output.includes('Test URL stays the same until')))resolve(m[1]);
        });
      });
    } finally {
      if(p.exitCode===null&&p.signalCode===null){const exited=once(p,'exit');p.kill();await exited;}
    }
  };
  const first=await start(true);
  assert.equal(await start(true),first);
  const regular=await start(false);
  assert.notEqual(regular,first);
  assert.notEqual(await start(false),regular);
  assert.equal(await start(true),first);
});
