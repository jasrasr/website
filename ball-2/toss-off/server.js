'use strict';
const http = require('node:http');
const { execFile } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createSensorReceiver, printSensorStartup } = require('../shared/sensor-receiver');
const { createGame } = require('./game');
const { version } = require('./package.json');
const game = createGame();
const port = Number(process.env.SCORE_PORT || 8787);
const uiHost = '127.0.0.1:' + port;
const uiOrigin = 'http://' + uiHost;
const lan = process.env.BALL2_LAN === '1';
const streamPort = Number(process.env.BALL2_PORT || 8080);
const files = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/rules.html': ['rules.html', 'text/html; charset=utf-8'],
  '/rules.js': ['rules.js', 'application/javascript; charset=utf-8'],
  '/score.js': ['score.js', 'application/javascript; charset=utf-8'],
};
const ui = http.createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'");
  if (req.headers.host !== uiHost) { res.writeHead(403).end(); return; }
  if (req.method === 'GET' && Object.hasOwn(files, req.url)) {
    const [file, mime] = files[req.url];
    res.writeHead(200, { 'Content-Type': mime }).end(readFileSync(join(__dirname, file)));
    return;
  }
  if (req.method === 'POST') {
    if (req.headers.origin !== uiOrigin) { res.writeHead(403).end(); return; }
    let data = {};
    if (['/start', '/practice', '/record', '/done'].includes(req.url)) {
      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (raw.length > 2048) { res.writeHead(413).end(); return; }
      }
      try { data = JSON.parse(raw || '{}'); } catch { res.writeHead(400).end(); return; }
      if (!data || typeof data !== 'object' || Array.isArray(data)) { res.writeHead(400).end(); return; }
    }
    if (req.url === '/start') game.start(false, data);
    else if (req.url === '/practice') game.start(true, data);
    else if (req.url === '/reset') game.reset();
    else if (req.url === '/finish') game.finish();
    else if (req.url === '/done') {
      if (!game.done(data.player)) { res.writeHead(409).end(); return; }
    }
    else if (req.url === '/restart') game.restart();
    else if (req.url === '/record') {
      if (![0, 1].includes(data.player) || !game.record(data.player, data.outcome, data.height)) {
        res.writeHead(422, { 'Content-Type': 'application/json' }).end(JSON.stringify({ ...game.state(), liveAvailable: lan, version }));
        return;
      }
    } else { res.writeHead(404).end(); return; }
  } else if (req.method !== 'GET' || req.url !== '/state') {
    res.writeHead(404).end(); return;
  }
  res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ ...game.state(), liveAvailable: lan, version }));
});
let uiReady = false, receiverReady = !lan, browserRequested = false;
function openBrowserWhenReady() {
  if (!uiReady || !receiverReady || browserRequested ||
      process.platform !== 'win32' || process.env.BALL2_OPEN_BROWSER !== '1') return;
  browserRequested = true;
  // Use the Windows URL handler, without shell interpolation of external input.
  execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
    "Start-Process -FilePath '" + uiOrigin + "'"], { windowsHide: true, timeout: 10000 },
    error => { if (error) console.warn('Open the scoreboard manually: ' + uiOrigin); });
}
ui.listen(port, '127.0.0.1', () => {
  console.log('Toss Count v' + version);
  console.log('Scoreboard: ' + uiOrigin);
  uiReady = true;
  openBrowserWhenReady();
});
if (lan) {
  const receiver = createSensorReceiver({
    port: streamPort,
    keepTestKey: process.env.BALL2_KEEP_TEST_KEY === '1',
    onConnect: game.resetStream,
    onEvent: game.sensor,
  });
  receiver.listen().then(info => {
    printSensorStartup(info);
    receiverReady = true;
    openBrowserWhenReady();
  }).catch(async error => {
    console.error('Could not start the Ball 2 receiver: ' + error.message);
    await receiver.close();
    ui.close();
    process.exitCode = 1;
  });
}
