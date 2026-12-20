'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { sensorEndpoints } = require('./lan-address');
const iface = (address, internal = false) => ({ address, internal });

test('Windows labels Wi-Fi and Ethernet and ignores unlisted virtual adapters regardless of alias', async () => {
  const opts = { platform:'win32',
    interfaces: {
      Ethernet: [iface('192.168.1.253')],
      'Wi-Fi': [iface('192.168.0.202')],
      'Ordinary-looking adapter': [iface('192.168.56.1')],
    },
    run: (program,args,options,done)=>{
      assert.equal(program,'powershell.exe');
      assert.match(args.at(-1),/Get-NetAdapter -Physical/);
      assert.match(args.at(-1),/Get-NetIPAddress -InterfaceIndex/);
      assert.equal(options.timeout,8000);
      done(null,'192.168.1.253|14|0\r\n192.168.0.202|9|0\r\n192.168.0.202|9|0\r\n192.168.1.199|1|16\r\n');
    },
  };
  assert.deepEqual(await sensorEndpoints(8080, '/session-key', opts), [
    {label:'Wi-Fi',url:'ws://192.168.0.202:8080/session-key'},
    {label:'Wi-Fi',url:'ws://192.168.1.199:8080/session-key'},
    {label:'Ethernet',url:'ws://192.168.1.253:8080/session-key'},
  ]);
});
test('Windows never guesses from virtual aliases when physical adapter discovery fails', async () => {
  const endpoints=await sensorEndpoints(8080,'/abc',{platform:'win32',interfaces:{Ethernet:[iface('192.168.56.1')]},
    run: (a,b,c,done)=>done(new Error('Unavailable')),
  });
  assert.deepEqual(endpoints,[]);
});
test('other platforms use available interface names, excluding known virtual, link-local and loopback', async () => {
  assert.deepEqual(await sensorEndpoints(9000,'/abc',{platform:'linux',interfaces:{
    eth0:[iface('10.0.0.10')], 'Wi-Fi':[iface('192.168.0.202')],
    Docker:[iface('172.19.0.1')], en0:[iface('169.254.0.8'),iface('fe80::1')], lo:[iface('127.0.0.1',true)],
  }}),[{label:'Wi-Fi',url:'ws://192.168.0.202:9000/abc'},{label:'Ethernet',url:'ws://10.0.0.10:9000/abc'}]);
});
