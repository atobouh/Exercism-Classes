// How much of the CCNA command set the simulator accepts:
//   node app/ui/bench/test/coverage.mjs
// Each line is typed for real; a line IOS would take but the bench rejects is listed.
import { createNetwork } from '../engine.js';

const common = ['show version', 'show clock', 'show users', 'show flash', 'show running-config', 'show startup-config', 'show running-config | include hostname', 'show running-config | section interface', 'show ip interface brief', 'show ip interface brief | include up', 'show ip interface', 'show interfaces', 'show interfaces description', 'show arp', 'show cdp neighbors', 'show cdp neighbors detail', 'show lldp neighbors', 'show logging', 'show history', 'show ip protocols', 'show ntp status', 'show ip ssh', 'ping 10.0.0.2', 'traceroute 10.0.0.2', 'write memory', 'copy running-config startup-config', 'terminal length 0'];
const global = ['hostname X1', 'enable secret Abc12345', 'no ip domain-lookup', 'banner motd #Keep out#', 'service password-encryption', 'ip domain name lab.local', 'username a secret Abc12345', 'crypto key generate rsa modulus 1024', 'ip ssh version 2', 'logging host 10.0.0.9', 'logging trap warnings', 'ntp server 10.0.0.9', 'snmp-server community public ro', 'cdp run', 'no cdp run', 'lldp run', 'ip name-server 10.0.0.9', 'ip host srv 10.0.0.9', 'aaa new-model', 'security passwords min-length 8', 'login block-for 60 attempts 3 within 30', 'clock timezone UTC 0', 'no ip http server'];
const line = ['line console 0', 'password Abc12345', 'login', 'exec-timeout 5 0', 'logging synchronous', 'exit', 'line vty 0 15', 'transport input ssh', 'login local', 'exit'];
const iface = ['description uplink', 'duplex auto', 'speed auto', 'shutdown', 'no shutdown', 'cdp enable', 'no cdp enable', 'lldp transmit'];
const router = { show: ['show ip route', 'show ip route static', 'show ip route ospf', 'show ip ospf', 'show ip ospf neighbor', 'show ip ospf interface', 'show ip ospf interface brief', 'show ip ospf database', 'show ip nat translations', 'show access-lists', 'show ip access-lists', 'show ip dhcp binding', 'show ip dhcp pool', 'show standby brief', 'show ipv6 interface brief', 'show ipv6 route', 'clear ip route *', 'clear arp-cache'], global: ['ip route 172.16.0.0 255.255.0.0 10.0.0.2', 'ip route 172.17.0.0 255.255.0.0 10.0.0.2 200', 'no ip route 172.16.0.0 255.255.0.0 10.0.0.2', 'router ospf 1', 'exit', 'ip dhcp pool P', 'exit', 'ip access-list extended E', 'permit tcp any any eq 80', 'exit', 'ip nat inside source static 10.0.0.9 1.2.3.4', 'ipv6 unicast-routing', 'key chain K'], iface: ['ip address 10.9.9.1 255.255.255.0', 'ip helper-address 10.0.0.9', 'ip nat inside', 'ip ospf cost 10', 'ip ospf priority 0', 'ip ospf hello-interval 5', 'ip ospf dead-interval 20', 'ip ospf network point-to-point', 'bandwidth 10000', 'ipv6 address 2001:db8::1/64', 'mtu 1400', 'no ip proxy-arp', 'negotiation auto'] };
const sw = { show: ['show vlan', 'show vlan brief', 'show interfaces trunk', 'show interfaces status', 'show interfaces switchport', 'show interfaces f0/1 switchport', 'show mac address-table', 'show mac address-table dynamic', 'show spanning-tree', 'show spanning-tree summary', 'show etherchannel summary', 'show port-security', 'show ip dhcp snooping', 'show ip arp inspection', 'clear mac address-table dynamic'], global: ['vlan 10', 'name A', 'exit', 'ip default-gateway 10.0.0.1', 'spanning-tree mode rapid-pvst', 'spanning-tree vlan 1 priority 4096', 'spanning-tree portfast default', 'ip dhcp snooping', 'ip dhcp snooping vlan 10', 'ip arp inspection vlan 10', 'errdisable recovery cause psecure-violation', 'vtp mode transparent'], iface: ['switchport mode access', 'switchport access vlan 10', 'switchport voice vlan 20', 'switchport port-security', 'switchport port-security aging time 10', 'switchport nonegotiate', 'spanning-tree portfast', 'spanning-tree bpduguard enable', 'storm-control broadcast level 20', 'ip dhcp snooping trust', 'ip arp inspection trust', 'ip dhcp snooping limit rate 10', 'channel-group 1 mode active', 'mls qos trust dscp', 'power inline auto'] };

function run(model, port, extra) {
  const net = createNetwork({ booted: true, devices: [{ id: 'D', model }], tasks: [] }, { tips: false });
  let total = 0; const missed = [];
  const type = l => {
    const n = net.session('D').lines.length; net.exec('D', l);
    return net.session('D').lines.slice(n + 1).some(x => x.cls === 'err');
  };
  const block = (mode, list) => { for (const l of list) { total++; if (type(l)) { missed.push(`${mode}: ${l}`); } } };
  type('enable');
  block('exec', [...common, ...extra.show]);
  type('configure terminal');
  block('config', [...global, ...extra.global]);
  block('config', line);
  type(`interface ${port}`);
  block('interface', [...iface, ...extra.iface]);
  return { total, missed };
}

let total = 0, missed = 0;
for (const [name, model, port, extra] of [['router', 'ISR4321', 'g0/0/0', router], ['switch', 'WS-C2960+24TC-L', 'f0/1', sw]]) {
  const r = run(model, port, extra);
  total += r.total; missed += r.missed.length;
  console.log(`${name}: ${r.total - r.missed.length} of ${r.total} accepted`);
  for (const m of r.missed) console.log('   ' + m);
}
console.log(`overall: ${total - missed} of ${total} (${Math.round((total - missed) / total * 100)}%)`);
