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
  const p = spawn(process.execPath, ['server.js'], { cwd: __dirname,
    env: { ...process.env, SCORE_PORT: ui, BALL2_PORT: sensor, BALL2_LAN: '1' } });
  t.after(() => p.kill());
  p.stdout.setEncoding('utf8');
  let output = '';
  const address = await new Promise((resolve, reject) => {
    p.once('exit', code => reject(new Error('server exited: ' + code)));
    p.stdout.on('data', line => {
      output += line;
      const match = output.match(/ws:\/\/<your-computer-LAN-IP>:(\d+\/[0-9a-f]+)\n/);
      if (match && output.includes('Scoreboard: ')) resolve('ws://127.0.0.1:' + match[1]);
    });
  });
  const api = async (path, post = false, data = {}) => {
    const r = await fetch(origin + path, post ? { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(data) } : {});
    assert.equal(r.status, 200);
    return r.json();
  };
  assert.match(await (await fetch(origin)).text(), /Toss Count/);
  assert.equal((await fetch(origin + '/reset', { method: 'POST', headers: { Origin: 'http://other.test' } })).status, 403);
  await api('/practice', true);
  assert.equal((await api('/record', true, {player:1,outcome:'catch',height:2})).players[1].streak, 1);
  await api('/reset', true);
  await api('/start', true);
  const ws = new WebSocket(address);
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
});
