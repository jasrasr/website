'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const { join } = require('node:path');
const manifest = require('./games.json');
const workspace = require('./package.json');
const lock = require('./package-lock.json');

test('the launcher registry, npm workspaces and lockfile describe the same runnable games', () => {
  const gameIds = Object.keys(manifest).sort();
  assert.deepEqual([...workspace.workspaces].sort(), gameIds);
  assert.deepEqual([...lock.packages[''].workspaces].sort(), gameIds);
  for (const id of gameIds) {
    assert.ok(manifest[id].name);
    assert.ok(existsSync(join(__dirname,id,'server.js')));
    const game = require('./' + id + '/package.json');
    assert.equal(lock.packages[id].version,game.version);
  }
});
