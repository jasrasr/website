'use strict';
const { execFile } = require('node:child_process');
const { networkInterfaces } = require('node:os');
const { isIPv4 } = require('node:net');

const WINDOWS_PHYSICAL_IPV4 = [
  "$ErrorActionPreference = 'Stop';",
  "Get-NetAdapter -Physical | Where-Object { $_.Status -eq 'Up' } | ForEach-Object {",
  '$adapter = $_;',
  'Get-NetIPAddress -InterfaceIndex $adapter.ifIndex -AddressFamily IPv4 -ErrorAction SilentlyContinue |',
  "Where-Object { $_.AddressState -eq 'Preferred' } | ForEach-Object {",
  "'{0}|{1}|{2}' -f $_.IPAddress, $adapter.NdisPhysicalMedium, $adapter.NdisMedium",
  '} }',
].join(' ');

function scanWindowsPhysical(run = execFile) {
  // Windows, not the adapter's alias, decides whether the adapter is physical.
  return new Promise(resolve => {
    run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', WINDOWS_PHYSICAL_IPV4],
      { windowsHide: true, timeout: 8000, maxBuffer: 65536 }, (error, stdout) => {
        if (error) return resolve([]);
        const entries = [];
        for (const line of stdout.split(/\r?\n/)) {
          const match = /^(\d+\.\d+\.\d+\.\d+)\|(\d*)\|(\d*)$/.exec(line.trim());
          if (!match) continue;
          const [, address, physical, medium] = match;
          // Prefer physical media: Wi-Fi may expose an Ethernet-compatible logical medium.
          const label = ['1','9'].includes(physical) || medium === '16' ? 'Wi-Fi'
            : physical === '14' || (['','0'].includes(physical) && medium === '0') ? 'Ethernet' : 'Physical LAN';
          entries.push({ address, label });
        }
        resolve(entries);
      });
  });
}

function scanNamedInterfaces(interfaces) {
  if (interfaces === undefined) {
    try { interfaces = networkInterfaces(); }
    catch { return []; }
  }
  const entries = [];
  for (const [name, addresses] of Object.entries(interfaces)) {
    if (/vEthernet|virtual|VMware|VirtualBox|WSL|Hyper-V|Docker|^veth|^br-|VPN|Tailscale|WireGuard|^utun|^tun\d|^tap\d|Bluetooth/i.test(name)) continue;
    const label = /wi[\s-]?fi|wlan|wireless|^wl/i.test(name) ? 'Wi-Fi'
      : /ethernet|^eth|^enp|^eno/i.test(name) ? 'Ethernet' : 'LAN';
    for (const { address, internal } of addresses ?? []) if (!internal) entries.push({ address, label });
  }
  return entries;
}

async function sensorEndpoints(port, path, { platform = process.platform, run, interfaces } = {}) {
  const entries = platform === 'win32' ? await scanWindowsPhysical(run) : scanNamedInterfaces(interfaces);
  const candidates = [];
  for (const { address, label } of entries) {
    if (!isIPv4(address)) continue;
    const [first, second] = address.split('.').map(Number);
    if (first === 0 || first === 127 || first >= 224 || (first === 169 && second === 254)) continue;
    const privateIP = first === 10 || (first === 172 && second >= 16 && second <= 31) || (first === 192 && second === 168);
    candidates.push({ address, label, priority: (privateIP ? 2 : 0) + (label === 'Wi-Fi' ? 1 : 0) });
  }
  candidates.sort((a,b)=>b.priority-a.priority);
  const seen = new Set();
  return candidates.flatMap(({address,label})=>{
    if (seen.has(address)) return [];
    seen.add(address);
    return [{ label, url:'ws://' + address + ':' + port + path }];
  });
}

module.exports = { sensorEndpoints };
