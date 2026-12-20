'use strict';
const http = require('node:http');
const { execFile } = require('node:child_process');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { streamSession } = require('./stream-session');
const { WebSocketServer } = require('ws');
const { sensorEndpoints } = require('./lan-address');
const { createGame } = require('./game');
const { version } = require('./package.json');
const game = createGame();
const port = Number(process.env.SCORE_PORT || 8787);
const uiHost = '127.0.0.1:' + port;
const uiOrigin = 'http://' + uiHost;
const lan = process.env.BALL2_LAN === '1';
const streamPort = Number(process.env.BALL2_PORT || 8080);
const session = lan ? streamSession({ keepTestKey: process.env.BALL2_KEEP_TEST_KEY === '1' }) : null;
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
  const receiver = http.createServer((req, res) => res.writeHead(404).end());
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 65536, perMessageDeflate: false });
  receiver.on('upgrade', (req, socket, head) => {
    if (req.url !== session.path || (session.expiresAt !== null && Date.now() >= session.expiresAt) || sockets.clients.size) { socket.destroy(); return; }
    sockets.handleUpgrade(req, socket, head, ws => sockets.emit('connection', ws));
  });
  sockets.on('connection', ws => {
    game.resetStream();
    ws.on('error', () => {});
    ws.on('message', (data, binary) => {
      if (binary) return;
      try { game.sensor(JSON.parse(data.toString('utf8'))); }
      catch (error) { if (!(error instanceof SyntaxError)) throw error; }
    });
  });
  receiver.listen(streamPort, '0.0.0.0', async () => {
    const endpoints = await sensorEndpoints(receiver.address().port, session.path);
    if (endpoints.length) {
      for (const [i, { label, url }] of endpoints.entries()) {
        const connection = { 'Wi-Fi': 'Wireless (Wi-Fi)', Ethernet: 'Wired (Ethernet)', 'Physical LAN': 'Physical adapter', LAN: 'Network adapter' }[label];
        console.log((i ? 'Alternate Sensor Lab address' : 'Sensor Lab address') + ' [' + connection + ']: ' + url);
      }
    } else {
      console.warn('No usable IPv4 address found for a physical network adapter. Connect the computer to the same network as the phone, then restart Live mode.');
    }
    if (session.expiresAt !== null) console.log('Test URL stays the same until ' + new Date(session.expiresAt).toLocaleString() + ' if the IP and port are unchanged.');
    if (session.testCacheFailed) console.warn('Could not save the test key. This launch uses a fresh session URL.');
    receiverReady = true;
    openBrowserWhenReady();
  });
}
