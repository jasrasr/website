'use strict';
const http = require('node:http');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { randomBytes } = require('node:crypto');
const { WebSocketServer } = require('ws');
const { createGame } = require('./game');
const game = createGame();
const port = Number(process.env.SCORE_PORT || 8787);
const uiHost = '127.0.0.1:' + port;
const uiOrigin = 'http://' + uiHost;
const lan = process.env.BALL2_LAN === '1';
const streamPort = Number(process.env.BALL2_PORT || 8080);
const streamPath = '/' + randomBytes(16).toString('hex');
const files = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/score.js': ['score.js', 'application/javascript; charset=utf-8'],
};
const ui = http.createServer((req, res) => {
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
    if (req.url === '/start') game.start(false);
    else if (req.url === '/practice') game.start(true);
    else if (req.url === '/reset') game.reset();
    else if (['/simulate/1', '/simulate/2'].includes(req.url)) {
      game.toss({ eventType: 'toss', ballId: 'practice-' + req.url.at(-1), time: 0 }, true);
    } else { res.writeHead(404).end(); return; }
  } else if (req.method !== 'GET' || req.url !== '/state') {
    res.writeHead(404).end(); return;
  }
  res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(game.state()));
});
ui.listen(port, '127.0.0.1', () => console.log('Scoreboard: ' + uiOrigin));
if (lan) {
  const receiver = http.createServer((req, res) => res.writeHead(404).end());
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 8192, perMessageDeflate: false });
  receiver.on('upgrade', (req, socket, head) => {
    if (req.url !== streamPath || sockets.clients.size) { socket.destroy(); return; }
    sockets.handleUpgrade(req, socket, head, ws => sockets.emit('connection', ws));
  });
  sockets.on('connection', ws => {
    ws.on('error', () => {});
    ws.on('message', (data, binary) => {
      if (binary) return;
      try { game.toss(JSON.parse(data.toString('utf8'))); }
      catch (error) { if (!(error instanceof SyntaxError)) throw error; }
    });
  });
  receiver.listen(streamPort, '0.0.0.0', () =>
    console.log('Sensor Lab address: ws://<your-computer-LAN-IP>:' + streamPort + streamPath));
}
