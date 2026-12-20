'use strict';
const http = require('node:http');
const { WebSocketServer } = require('ws');
const { streamSession } = require('./stream-session');
const { sensorEndpoints } = require('./lan-address');

// A transport for any Ball 2 game. Consumers own event interpretation and scoring.
function createSensorReceiver({
  port = 8080, keepTestKey = false, onEvent, onConnect = () => {},
  findEndpoints = sensorEndpoints,
} = {}) {
  if (typeof onEvent !== 'function') throw new TypeError('A Ball 2 event handler is required.');
  const session = streamSession({ keepTestKey });
  const server = http.createServer((req, res) => res.writeHead(404).end());
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 65536, perMessageDeflate: false });
  server.on('upgrade', (req, socket, head) => {
    if (req.url !== session.path || (session.expiresAt !== null && Date.now() >= session.expiresAt) ||
        sockets.clients.size) {
      socket.destroy();
      return;
    }
    sockets.handleUpgrade(req, socket, head, ws => sockets.emit('connection', ws));
  });
  sockets.on('connection', ws => {
    onConnect();
    ws.on('error', () => {});
    ws.on('message', (data, binary) => {
      if (binary) return;
      let event;
      try { event = JSON.parse(data.toString('utf8')); }
      catch (error) { if (!(error instanceof SyntaxError)) throw error; return; }
      if (!event || typeof event !== 'object' || Array.isArray(event)) return;
      onEvent(event);
    });
  });
  return {
    async listen() {
      await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(port, '0.0.0.0', () => {
          server.removeListener('error', reject);
          resolve();
        });
      });
      const endpoints = await findEndpoints(server.address().port, session.path);
      return { endpoints, expiresAt: session.expiresAt, testCacheFailed: session.testCacheFailed === true };
    },
    close() {
      for (const client of sockets.clients) client.terminate();
      sockets.close();
      return new Promise((resolve, reject) => server.close(error => {
        if (error && error.code !== 'ERR_SERVER_NOT_RUNNING') reject(error);
        else resolve();
      }));
    },
  };
}

function printSensorStartup({ endpoints, expiresAt, testCacheFailed }, logger = console) {
  if (endpoints.length) {
    for (const [i, { label, url }] of endpoints.entries()) {
      const connection = { 'Wi-Fi': 'Wireless (Wi-Fi)', Ethernet: 'Wired (Ethernet)', 'Physical LAN': 'Physical adapter', LAN: 'Network adapter' }[label];
      logger.log((i ? 'Alternate Sensor Lab address' : 'Sensor Lab address') + ' [' + connection + ']: ' + url);
    }
  } else {
    logger.warn('No usable IPv4 address found for a physical network adapter. Connect the computer to the same network as the phone, then restart Live mode.');
  }
  if (expiresAt !== null) logger.log('Test URL stays the same until ' + new Date(expiresAt).toLocaleString() + ' if the IP and port are unchanged.');
  if (testCacheFailed) logger.warn('Could not save the test key. This launch uses a fresh session URL.');
}

module.exports = { createSensorReceiver, printSensorStartup };
