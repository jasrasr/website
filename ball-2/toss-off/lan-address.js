'use strict';
const { networkInterfaces } = require('node:os');
const { isIPv4 } = require('node:net');

function sensorAddresses(port, path, interfaces) {
  if (interfaces === undefined) {
    try { interfaces = networkInterfaces(); }
    catch { return []; }
  }
  const candidates = [];
  for (const [name, entries] of Object.entries(interfaces)) {
    // Don't point a phone at host-only bridges, VPNs, or container interfaces.
    if (/vEthernet|virtual|VMware|VirtualBox|WSL|Hyper-V|Docker|^veth|^br-|VPN|Tailscale|WireGuard|^utun|^tun\d|^tap\d|Bluetooth/i.test(name)) continue;
    const wireless = /wi[\s-]?fi|wlan|wireless|^wl/i.test(name);
    for (const { address, internal } of entries ?? []) {
      if (internal || !isIPv4(address)) continue;
      const [first, second] = address.split('.').map(Number);
      if (first === 0 || first === 127 || first >= 224 || (first === 169 && second === 254)) continue;
      const privateIP = first === 10 || (first === 172 && second >= 16 && second <= 31) || (first === 192 && second === 168);
      candidates.push({ address, priority: (privateIP ? 2 : 0) + (wireless ? 1 : 0) });
    }
  }
  candidates.sort((a,b)=>b.priority-a.priority);
  return [...new Set(candidates.map(({address})=>'ws://' + address + ':' + port + path))];
}

module.exports = { sensorAddresses };
