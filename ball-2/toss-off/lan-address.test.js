'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { sensorAddresses } = require('./lan-address');
const iface = (address, internal = false) => ({ address, internal });

test('prefer Windows Wi-Fi LAN and print the complete URL and path', () => {
  assert.deepEqual(sensorAddresses(8080, '/session-key', {
    Ethernet: [iface('192.168.1.253')],
    'Wi-Fi': [iface('fe80::2'),iface('192.168.0.202')],
    'Wi-Fi 2': [iface('192.168.0.202')],
    'vEthernet (WSL)': [iface('172.19.0.1')],
    'Loopback Pseudo-Interface 1': [iface('127.0.0.1', true)],
  }), ['ws://192.168.0.202:8080/session-key', 'ws://192.168.1.253:8080/session-key']);
});
test('support wired LAN and custom ports without inventing an address when disconnected', () => {
  assert.deepEqual(sensorAddresses(9000, '/abc', { eth0:[iface('10.0.0.10')] }), ['ws://10.0.0.10:9000/abc']);
  assert.deepEqual(sensorAddresses(8080, '/abc', {
    en0:[iface('169.254.0.8'),iface('fe80::1')], tun0:[iface('10.0.1.1')], lo:[iface('127.0.0.1',true)],
  }), []);
});
