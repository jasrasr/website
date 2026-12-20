'use strict';
const { test } = require('node:test');
const { once } = require('node:events');
const assert = require('node:assert/strict');
const WebSocket = require('ws');
const { createSensorReceiver, printSensorStartup } = require('./sensor-receiver');

test('a non-Toss consumer can receive Ball 2 events and reset on reconnect', { timeout: 5000 }, async t => {
  const seen = [];
  const receiver = createSensorReceiver({
    port: 0,
    onConnect: () => seen.push('connected'),
    onEvent: event => seen.push([event.ballId,event.eventType]),
    findEndpoints: async (port,path) => [{label:'Ethernet', url:'ws://127.0.0.1:' + port + path}],
  });
  t.after(()=>receiver.close());
  const startup = await receiver.listen();
  const url = startup.endpoints[0].url;
  assert.match(url, /^ws:\/\/127\.0\.0\.1:\d+\/[a-f0-9]{32}$/);
  const out = [];
  printSensorStartup(startup, {log: line=>out.push(line),warn: line=>out.push(line)});
  assert.deepEqual(out,['Sensor Lab address [Wired (Ethernet)]: ' + url]);
  const wrong = new URL(url);
  wrong.pathname = '/wrong-session';
  const unauthorized = new WebSocket(wrong);
  await once(unauthorized,'error');
  const first = new WebSocket(url);
  await once(first,'open');
  first.send('{');
  first.send(JSON.stringify([1,2]));
  first.send(Buffer.from('binary'));
  first.send(JSON.stringify({ballId:'blue',eventType:'spin',time:1}));
  first.send(JSON.stringify({ballId:'red',eventType:'roll',time:2}));
  const firstClosed = once(first,'close');
  first.close();
  await firstClosed;
  const next = new WebSocket(url);
  await once(next,'open');
  const nextClosed = once(next,'close');
  next.close();
  await nextClosed;
  assert.deepEqual(seen,['connected',['blue','spin'],['red','roll'],'connected']);
});
