'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, readdirSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { streamSession, TEST_KEY_TTL_MS } = require('./stream-session');

test('standard launches generate fresh keys without writing test state', t=>{
  const directory=mkdtempSync(join(tmpdir(),'toss-session-'));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const first=streamSession({directory}), second=streamSession({directory});
  assert.match(first.path,/^\/[a-f0-9]{32}$/);
  assert.notEqual(first.path,second.path);
  assert.equal(first.expiresAt,null);
  assert.deepEqual(readdirSync(directory),[]);
});
test('test launches reuse the random key without extending its 8-hour lifetime', t=>{
  const directory=mkdtempSync(join(tmpdir(),'toss-session-')), now=50_000;
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const opts={directory,keepTestKey:true,now};
  const first=streamSession(opts);
  assert.equal(first.expiresAt,now+TEST_KEY_TTL_MS);
  assert.deepEqual(streamSession({...opts,now:first.expiresAt-1}),first);
  assert.notEqual(streamSession({directory}).path,first.path);
  const next=streamSession({...opts,now:first.expiresAt});
  assert.notEqual(next.path,first.path);
  assert.equal(next.expiresAt,first.expiresAt+TEST_KEY_TTL_MS);
});
test('invalid test cache is replaced and a write failure still gives a fresh session', t=>{
  const directory=mkdtempSync(join(tmpdir(),'toss-session-')), now=50_000;
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const file=join(directory,'sensor-test-session.json');
  writeFileSync(file,JSON.stringify({key:'aaaa',expiresAt:now+100}));
  const opts={directory,keepTestKey:true,now};
  assert.match(streamSession(opts).path,/^\/[a-f0-9]{32}$/);
  const fallback=streamSession({...opts,directory:file});
  assert.match(fallback.path,/^\/[a-f0-9]{32}$/);
  assert.equal(fallback.testCacheFailed,true);
  assert.equal(fallback.expiresAt,null);
});
