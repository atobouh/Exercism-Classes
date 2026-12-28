// Prints the simulator's show output for test/fidelity.py to read.
import { createNetwork } from '../engine.js';
const sw = (id, config) => ({ id, model: 'WS-C2960+24TC-L', config });
const rt = (id, config) => ({ id, model: 'ISR4321', config });
const s1 = 'vlan 10\n name SALES\nvlan 20\n name ENG\ninterface fa0/1\n switchport mode access\n switchport access vlan 10\n spanning-tree portfast\n description to-PC\ninterface fa0/3\n switchport mode access\n switchport access vlan 10\ninterface fa0/2\n switchport mode access\n switchport port-security\ninterface range g0/1 - 2\n switchport mode trunk\n channel-group 1 mode active';
const r1 = 'interface g0/0/0\n ip address 10.0.0.1 255.255.255.0\n no shutdown\n standby 1 ip 10.0.0.254\n standby 1 preempt\ninterface g0/0/1\n ip address 10.0.12.1 255.255.255.252\n no shutdown\ninterface loopback 0\n ip address 1.1.1.1 255.255.255.255\nrouter ospf 1\n network 0.0.0.0 255.255.255.255 area 0\nip route 172.16.0.0 255.255.0.0 10.0.12.2\nip route 0.0.0.0 0.0.0.0 10.0.12.2\naccess-list 10 permit 10.0.0.0 0.0.0.255\nip nat pool P 203.0.113.1 203.0.113.5 netmask 255.255.255.0\nip dhcp pool LAN\n network 10.0.0.0 255.255.255.0';
const net = createNetwork({
  booted: true,
  devices: [sw('S1', s1), sw('S2', 'vlan 10\nvlan 20\ninterface range g0/1 - 2\n switchport mode trunk\n channel-group 1 mode active'),
    rt('R1', r1), rt('R2', 'interface g0/0/1\n ip address 10.0.12.2 255.255.255.252\n no shutdown\nrouter ospf 1\n network 0.0.0.0 255.255.255.255 area 0'),
    { id: 'A', model: 'PC', ip: '10.0.0.10', mask: '255.255.255.0', gateway: '10.0.0.1' }],
  cables: [{ type: 'cross', a: 'S1 G0/1', b: 'S2 G0/1' }, { type: 'cross', a: 'S1 G0/2', b: 'S2 G0/2' }, { a: 'R1 G0/0/0', b: 'S1 F0/3' }, { type: 'cross', a: 'R1 G0/0/1', b: 'R2 G0/0/1' }, { a: 'A NIC', b: 'S1 F0/1' }], tasks: [],
});
for (let i = 0; i < 8; i++) net.tick(8000);
net.exec('A', 'ping 10.0.0.1');
const out = {};
const cmds = { S1: ['show vlan brief', 'show interfaces trunk', 'show interfaces status', 'show spanning-tree', 'show mac address-table', 'show etherchannel summary', 'show cdp neighbors', 'show interfaces switchport', 'show port-security', 'show version', 'show interfaces'],
  R1: ['show ip interface brief', 'show ip route', 'show ip ospf neighbor', 'show ip ospf interface brief', 'show standby brief', 'show interfaces', 'show ip interface', 'show access-lists', 'show arp', 'show version', 'show cdp neighbors detail', 'show ip protocols', 'show ip dhcp pool', 'show clock', 'show ip ssh'] };
for (const [d, list] of Object.entries(cmds)) {
  net.exec(d, 'enable');
  for (const c of list) { const n = net.session(d).lines.length; net.exec(d, c); out[`${d}|${c}`] = net.session(d).lines.slice(n + 1).map(l => l.text).join('\n'); }
}
console.log(JSON.stringify(out));
