'use strict';
const { randomBytes } = require('node:crypto');
const { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } = require('node:fs');
const { homedir } = require('node:os');
const { join } = require('node:path');
const TEST_KEY_TTL_MS = 8 * 60 * 60 * 1000;
const newKey = () => randomBytes(16).toString('hex');

function streamSession({ keepTestKey = false, directory, now = Date.now() } = {}) {
  if (!keepTestKey) return { path: '/' + newKey(), expiresAt: null };
  directory ??= join(process.env.LOCALAPPDATA || process.env.XDG_STATE_HOME || join(homedir(), '.local', 'state'), 'TossCount');
  const file = join(directory, 'sensor-test-session.json');
  try {
    const record = JSON.parse(readFileSync(file, 'utf8'));
    if (typeof record?.key === 'string' && /^[a-f0-9]{32}$/.test(record.key) &&
        Number.isSafeInteger(record.expiresAt) && record.expiresAt > now && record.expiresAt <= now + TEST_KEY_TTL_MS) {
      return { path: '/' + record.key, expiresAt: record.expiresAt };
    }
  } catch {}
  const key = newKey(), expiresAt = now + TEST_KEY_TTL_MS;
  const temp = join(directory, '.session-' + newKey() + '.tmp');
  try {
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    writeFileSync(temp, JSON.stringify({ key, expiresAt }), { flag: 'wx', mode: 0o600 });
    renameSync(temp, file);
    return { path: '/' + key, expiresAt };
  } catch {
    try { rmSync(temp, { force: true }); } catch {}
    return { path: '/' + key, expiresAt: null, testCacheFailed: true };
  }
}

module.exports = { streamSession, TEST_KEY_TTL_MS };
