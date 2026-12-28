// One solution per shipped lab, keyed by lab id. `labs.test.mjs` runs each
// one against its lab and insists every task passes.
//
// A solution is what a student who understood the chapter would do: the
// cables, the configuration and the checks, in order. Keep them literal —
// they are the proof that the lab can be finished, and the answer key.

/** Types IOS lines into a device, starting from the exec prompt. */
const ios = (net, dev, ...lines) => {
  net.exec(dev, 'enable');
  for (const line of lines.flat()) net.exec(dev, line);
};

/** Opens a console from `pc` onto `dev`, the way the bench does. */
const console_ = (net, pc, dev) => {
  net.plug('console', `${pc} COM1`, `${dev} CON`);
  net.markOpened(dev);
};

/**
 * Long enough for boot, spanning tree and OSPF to settle. Several passes, not
 * one long jump: each `tick` runs the protocols once, and an OSPF neighbour
 * only reaches FULL on a pass at least four seconds after the one that met it.
 */
const settle = net => {
  for (let i = 0; i < 6; i++) net.tick(8000);
};

export const SOLUTIONS = {
  'itn-02-office-online'(net) {
    console_(net, 'PC-A', 'R1');
    ios(net, 'R1', 'configure terminal', 'interface g0/0/0', 'ip address 192.168.10.1 255.255.255.0', 'no shutdown', 'end');
    net.plug('straight', 'R1 G0/0/0', 'S1 G0/1');
    net.plug('straight', 'PC-A NIC', 'S1 F0/1');
    net.plug('straight', 'PC-B NIC', 'S1 F0/2');
    net.setPC('PC-B', { ip: '192.168.10.11', mask: '255.255.255.0', gateway: '192.168.10.1' });
    settle(net);
    net.exec('PC-B', 'ping 192.168.10.1');
  },

  'itn-04-fibre-between-floors'(net) {
    net.insertSfp('S1', 'G0/1s', 'GLC-SX-MMD');
    net.insertSfp('S2', 'G0/1s', 'GLC-SX-MMD');
    net.plug('fiber', 'S1 G0/1s', 'S2 G0/1s');
    net.plug('straight', 'PC-A NIC', 'S1 F0/1');
    net.plug('straight', 'PC-B NIC', 'S2 F0/1');
    settle(net);
    net.exec('PC-A', 'ping 192.168.1.11');
  },

  'itn-07-where-the-frames-go'(net) {
    console_(net, 'PC-A', 'S1');
    net.exec('S1', 'show mac address-table');
    net.exec('PC-A', 'ping 192.168.5.11');
    net.exec('PC-B', 'ping 192.168.5.12');
    net.exec('PC-C', 'ping 192.168.5.10');
  },

  'itn-09-who-has-that-address'(net) {
    net.setPC('PC-A', { ip: '192.168.10.10', mask: '255.255.255.0', gateway: '192.168.10.1' });
    net.setPC('PC-B', { ip: '192.168.20.10', mask: '255.255.255.0', gateway: '192.168.20.1' });
    settle(net);
    net.exec('PC-A', 'ping 192.168.20.10');
    net.exec('PC-A', 'arp -a');
    console_(net, 'PC-A', 'R1');
    net.exec('R1', 'show arp');
  },

  'itn-10-a-router-from-scratch'(net) {
    console_(net, 'PC-A', 'R1');
    ios(net, 'R1', 'configure terminal',
      'interface g0/0/0', 'ip address 10.1.1.1 255.255.255.0', 'no shutdown', 'exit',
      'interface g0/0/1', 'ip address 10.1.2.1 255.255.255.0', 'no shutdown', 'end');
    net.plug('straight', 'R1 G0/0/0', 'S1 G0/1');
    net.plug('straight', 'PC-A NIC', 'S1 F0/1');
    net.plug('straight', 'R1 G0/0/1', 'SERVER NIC');
    settle(net);
    net.exec('PC-A', 'ping 10.1.2.10');
  },

  'itn-11-split-the-office'(net) {
    console_(net, 'PC-A', 'R1');
    ios(net, 'R1', 'configure terminal',
      'interface g0/0/0', 'ip address 192.168.20.1 255.255.255.192', 'no shutdown', 'exit',
      'interface g0/0/1', 'ip address 192.168.20.65 255.255.255.192', 'no shutdown', 'end');
    net.setPC('PC-A', { ip: '192.168.20.10', mask: '255.255.255.192', gateway: '192.168.20.1' });
    net.setPC('PC-B', { ip: '192.168.20.70', mask: '255.255.255.192', gateway: '192.168.20.65' });
    settle(net);
    net.exec('PC-A', 'ping 192.168.20.70');
  },

  'itn-13-how-far-does-it-get'(net) {
    net.exec('PC-A', 'ping 192.168.2.10'); // fails: no route either way
    net.exec('PC-A', 'tracert 192.168.2.10');
    console_(net, 'PC-A', 'R1');
    ios(net, 'R1', 'configure terminal', 'ip route 192.168.2.0 255.255.255.0 10.0.0.2', 'end');
    ios(net, 'R2', 'configure terminal', 'ip route 192.168.1.0 255.255.255.0 10.0.0.1', 'end');
    settle(net);
    net.exec('PC-A', 'ping 192.168.2.10');
  },

  'itn-17-the-whole-small-network'(net) {
    net.plug('straight', 'R1 G0/0/0', 'S1 G0/1');
    net.plug('straight', 'PC-A NIC', 'S1 F0/1');
    net.plug('straight', 'SERVER NIC', 'S1 F0/2');
    console_(net, 'PC-A', 'R1');
    ios(net, 'R1', 'configure terminal',
      'interface g0/0/0', 'ip address 192.168.10.1 255.255.255.0', 'no shutdown', 'exit',
      'interface g0/0/1', 'ip address 203.0.113.2 255.255.255.252', 'no shutdown', 'exit',
      'ip route 0.0.0.0 0.0.0.0 203.0.113.1', 'end');
    net.setPC('PC-A', { ip: '192.168.10.10', mask: '255.255.255.0', gateway: '192.168.10.1' });
    settle(net);
    net.exec('PC-A', 'ping 8.8.8.8');
  },

  'srwe-01-two-switches-one-link'(net) {
    console_(net, 'PC-A', 'S1');
    ios(net, 'S1', 'configure terminal', 'hostname S1', 'interface vlan 1', 'ip address 192.168.1.2 255.255.255.0', 'no shutdown', 'end');
    ios(net, 'S2', 'configure terminal', 'hostname S2', 'interface vlan 1', 'ip address 192.168.1.3 255.255.255.0', 'no shutdown', 'end');
    net.plug('cross', 'S1 G0/1', 'S2 G0/1');
    settle(net);
    net.exec('S1', 'ping 192.168.1.3');
  },

  'srwe-05-fifteen-seconds-at-a-time'(net) {
    console_(net, 'PC-A', 'S1');
    net.plug('cross', 'S1 G0/1', 'S2 G0/1');
    net.plug('straight', 'PC-A NIC', 'S1 F0/1');
    net.plug('straight', 'PC-B NIC', 'S2 F0/1');
    net.exec('S1', 'show spanning-tree');
    net.exec('PC-A', 'ping 192.168.1.11'); // too early: the ports are still listening
    settle(net);
    net.exec('PC-A', 'ping 192.168.1.11');
  },

  'srwe-04-routing-on-the-switch-itself'(net) {
    console_(net, 'LAPTOP', 'MLS');
    ios(net, 'MLS', 'configure terminal',
      'interface vlan 10', 'ip address 192.168.10.1 255.255.255.0', 'no shutdown', 'exit',
      'interface vlan 20', 'ip address 192.168.20.1 255.255.255.0', 'no shutdown', 'exit',
      'ip routing', 'end');
    settle(net);
  },

  'srwe-07-addresses-on-demand'(net) {
    console_(net, 'PC-HQ', 'R1');
    ios(net, 'R1', 'configure terminal',
      'ip dhcp excluded-address 192.168.10.1 192.168.10.9',
      'ip dhcp pool HQ', 'network 192.168.10.0 255.255.255.0', 'default-router 192.168.10.1', 'exit',
      'ip dhcp pool BRANCH', 'network 192.168.20.0 255.255.255.0', 'default-router 192.168.20.1', 'end');
    ios(net, 'R2', 'configure terminal', 'interface g0/0/0', 'ip helper-address 10.0.0.1', 'end');
    settle(net);
    net.exec('PC-HQ', 'ipconfig /renew');
    net.exec('PC-BRANCH', 'ipconfig /renew');
    net.tick(5000);
    net.exec('PC-HQ', 'ping 192.168.20.2');
  },

  'srwe-13-a-wireless-branch'(net) {
    net.plug('straight', 'AP1 G0', 'S1 F0/5');
    net.setWifi('AP1', { ssid: 'BRANCH-WIFI', key: 'coffee-and-cables' });
    net.setWifi('LAPTOP', { ssid: 'BRANCH-WIFI', key: 'coffee-and-cables' });
    net.setWifi('PHONE', { ssid: 'BRANCH-WIFI', key: 'coffee-and-cables' });
    settle(net);
    net.exec('LAPTOP', 'ipconfig /renew');
    net.tick(5000);
    net.exec('LAPTOP', 'ping 192.168.30.1');
  },

  'srwe-14-which-route-wins'(net) {
    console_(net, 'PC-A', 'R1');
    ios(net, 'R1', 'configure terminal', 'ip route 192.168.3.0 255.255.255.0 10.0.0.2', 'end');
    settle(net);
    ios(net, 'R1', 'configure terminal', 'ip route 192.168.3.128 255.255.255.128 10.0.1.2', 'end');
    settle(net);
    net.exec('PC-A', 'ping 192.168.3.10');
    net.exec('PC-A', 'ping 192.168.3.130');
  },

  'srwe-15-write-the-routes'(net) {
    console_(net, 'PC-A', 'R1');
    ios(net, 'R1', 'configure terminal', 'ip route 0.0.0.0 0.0.0.0 10.0.0.2', 'end');
    ios(net, 'R3', 'configure terminal', 'ip route 0.0.0.0 0.0.0.0 10.0.1.1', 'end');
    settle(net);
    net.exec('PC-A', 'ping 192.168.3.10');
  },

  'srwe-16-find-the-broken-route'(net) {
    net.exec('PC-A', 'ping 192.168.3.10'); // fails: R1's next hop is not on the link
    console_(net, 'PC-A', 'R1');
    ios(net, 'R1', 'configure terminal',
      'no ip route 192.168.3.0 255.255.255.0 10.0.0.6',
      'ip route 192.168.3.0 255.255.255.0 10.0.0.2', 'end');
    settle(net);
    net.exec('PC-A', 'ping 192.168.3.10');
    net.exec('PC-C', 'ping 192.168.1.10');
  },

  'ensa-01-neighbours-meet'(net) {
    console_(net, 'PC-A', 'R3');
    ios(net, 'R3', 'configure terminal', 'router ospf 1', 'router-id 3.3.3.3',
      'network 10.0.0.0 0.0.0.255 area 0', 'network 3.3.3.3 0.0.0.0 area 0', 'end',
      'clear ip ospf process'); // IOS keeps the first router ID until the process restarts
    settle(net);
    net.exec('R3', 'show ip ospf neighbor');
    net.exec('R3', 'ping 1.1.1.1');
  },

  'ensa-02-ospf-across-three-routers'(net) {
    console_(net, 'PC-A', 'R1');
    ios(net, 'R1', 'configure terminal', 'router ospf 1',
      'network 192.168.1.0 0.0.0.255 area 0', 'network 10.0.12.0 0.0.0.3 area 0', 'network 10.0.13.0 0.0.0.3 area 0',
      'passive-interface g0/0/0', 'end');
    ios(net, 'R2', 'configure terminal', 'router ospf 1',
      'network 10.0.12.0 0.0.0.3 area 0', 'network 10.0.23.0 0.0.0.3 area 0', 'end');
    ios(net, 'R3', 'configure terminal', 'router ospf 1',
      'network 192.168.3.0 0.0.0.255 area 0', 'network 10.0.13.0 0.0.0.3 area 0', 'network 10.0.23.0 0.0.0.3 area 0',
      'passive-interface g0/0/0', 'end');
    settle(net);
    net.exec('PC-A', 'ping 192.168.3.10');
  },

  'ensa-05-keep-the-guests-out'(net) {
    net.exec('PC-GUEST', 'ping 192.168.30.50'); // works, and it should not
    console_(net, 'PC-STAFF', 'R1');
    ios(net, 'R1', 'configure terminal',
      'access-list 10 deny 192.168.20.0 0.0.0.255', 'access-list 10 permit any',
      'interface g0/0/2', 'ip access-group 10 out', 'end');
    settle(net);
  },

  'ensa-05-only-what-the-rule-allows'(net) {
    console_(net, 'PC-STAFF', 'R1');
    ios(net, 'R1', 'configure terminal',
      'ip access-list extended CONTRACT',
      'deny icmp 192.168.20.0 0.0.0.255 host 192.168.30.50',
      'permit ip any any', 'exit',
      'interface g0/0/1', 'ip access-group CONTRACT in', 'end');
    settle(net);
  },

  'ensa-06-one-address-for-everyone'(net) {
    net.exec('PC-A', 'ping 8.8.8.8'); // no route back for a private address
    console_(net, 'PC-A', 'R1');
    ios(net, 'R1', 'configure terminal',
      'interface g0/0/0', 'ip nat inside', 'exit',
      'interface g0/0/1', 'ip nat outside', 'exit',
      'access-list 1 permit 192.168.10.0 0.0.0.255',
      'ip nat inside source list 1 interface g0/0/1 overload', 'end');
    settle(net);
    net.exec('PC-A', 'ping 8.8.8.8');
    net.exec('PC-B', 'ping 8.8.8.8');
  },

  'ensa-06-reach-the-server-from-outside'(net) {
    net.exec('VISITOR', 'ping 203.0.113.10'); // nothing owns that address yet
    console_(net, 'WEB', 'R1');
    ios(net, 'R1', 'configure terminal',
      'interface g0/0/0', 'ip nat inside', 'exit',
      'interface g0/0/1', 'ip nat outside', 'exit',
      'ip nat inside source static 192.168.10.50 203.0.113.10', 'end');
    settle(net);
    net.exec('VISITOR', 'ping 203.0.113.10');
  },

  'ensa-12-the-branch-is-down'(net) {
    net.exec('PC-BRANCH', 'ping 192.168.10.50');
    ios(net, 'R2', 'configure terminal', 'router ospf 1', 'network 192.168.20.0 0.0.0.255 area 0', 'end');
    settle(net);
    ios(net, 'R1', 'configure terminal', 'interface g0/0/0', 'no ip access-group 20 out', 'end');
    settle(net);
    net.exec('PC-BRANCH', 'ping 192.168.10.50');
    net.exec('SERVER', 'ping 192.168.20.10');
  },

  'field-02-vlsm-the-campus'(net) {
    console_(net, 'PC-SALES', 'R1');
    ios(net, 'R1', 'configure terminal',
      'interface g0/0/0', 'ip address 192.168.100.1 255.255.255.128', 'no shutdown', 'exit',
      'interface g0/0/1', 'ip address 192.168.100.129 255.255.255.192', 'no shutdown', 'exit',
      'interface g0/0/2', 'ip address 192.168.100.193 255.255.255.224', 'no shutdown', 'end');
    net.setPC('PC-SALES', { ip: '192.168.100.10', mask: '255.255.255.128', gateway: '192.168.100.1' });
    net.setPC('PC-ENG', { ip: '192.168.100.140', mask: '255.255.255.192', gateway: '192.168.100.129' });
    net.setPC('PC-ADMIN', { ip: '192.168.100.200', mask: '255.255.255.224', gateway: '192.168.100.193' });
    settle(net);
    net.exec('PC-SALES', 'ping 192.168.100.200');
  },

  'field-05-two-networks-one-building'(net) {
    net.plug('straight', 'AP-STAFF G0', 'S1 F0/5');
    net.plug('straight', 'AP-GUEST G0', 'S1 F0/6');
    net.setWifi('AP-STAFF', { ssid: 'CAMPUS-STAFF', key: 'staff-only-2026' });
    net.setWifi('AP-GUEST', { ssid: 'CAMPUS-GUEST', key: 'welcome-guest' });
    net.setWifi('LAPTOP', { ssid: 'CAMPUS-STAFF', key: 'staff-only-2026' });
    net.setWifi('PHONE', { ssid: 'CAMPUS-GUEST', key: 'welcome-guest' });
    net.setWifi('TABLET', { ssid: 'CAMPUS-GUEST', key: 'welcome-guest' });
    settle(net);
    net.exec('TABLET', 'ipconfig /renew');
    net.exec('LAPTOP', 'ipconfig /renew');
    net.tick(5000);
    net.exec('LAPTOP', 'ping 192.168.40.1');
  },

  'field-14-troubleshoot-any-network'(net) {
    net.exec('PC-ENG', 'ping 192.168.20.1');
    ios(net, 'S1', 'configure terminal', 'interface g0/1', 'switchport mode trunk', 'end');
    settle(net);
    ios(net, 'R1', 'configure terminal', 'interface g0/0/1.20', 'no shutdown', 'end');
    settle(net);
    ios(net, 'R1', 'configure terminal', 'ip route 0.0.0.0 0.0.0.0 10.0.0.2', 'end');
    settle(net);
    net.exec('PC-ENG', 'ping 192.168.50.50');
    net.exec('PC-SALES', 'ping 192.168.50.50');
  },

  'srwe-06-two-links-one-pipe'(net) {
    console_(net, 'PC-A', 'S1');
    for (const s of ['S1', 'S2']) ios(net, s, 'configure terminal', 'interface range g0/1 - 2', 'channel-group 1 mode active', 'exit', 'interface port-channel 1', 'switchport mode trunk', 'end');
    settle(net);
    net.exec('PC-A', 'ping 192.168.10.11');
  },

  'srwe-06-fix-the-bundle'(net) {
    console_(net, 'PC-A', 'S1');
    ios(net, 'S1', 'configure terminal', 'interface range g0/1 - 2', 'channel-group 1 mode active', 'end');
    ios(net, 'S2', 'configure terminal', 'interface g0/2', 'switchport trunk native vlan 1', 'end');
    settle(net);
    net.exec('PC-A', 'ping 192.168.10.11');
  },

  'srwe-11-one-desk-one-device'(net) {
    console_(net, 'INTRUDER', 'S1');
    ios(net, 'S1', 'configure terminal', 'interface f0/1', 'switchport port-security', 'switchport port-security mac-address sticky', 'end');
    net.exec('PC-A', 'ping 192.168.10.50');
    const move = to => { net.remove(net.cables.find(c => [c.a, c.b].some(x => x.dev === 'S1' && x.port === 'F0/1'))); net.plug('straight', `${to} NIC`, 'S1 F0/1'); settle(net); };
    net.tick(1000);
    move('INTRUDER');
    net.exec('INTRUDER', 'ping 192.168.10.50');
    net.tick(5000);
    move('PC-A');
    ios(net, 'S1', 'configure terminal', 'interface f0/1', 'shutdown', 'no shutdown', 'end');
    settle(net);
  },

  'srwe-11-two-allowed'(net) {
    console_(net, 'SERVER', 'S1');
    ios(net, 'S1', 'configure terminal', 'interface f0/3', 'switchport port-security maximum 2', 'switchport port-security violation restrict', 'switchport port-security', 'end');
    net.exec('PC-A', 'ping 192.168.10.50');
    net.exec('PHONE-PC', 'ping 192.168.10.50');
    net.plug('straight', 'GUEST NIC', 'HUB P4');
    settle(net);
    net.exec('GUEST', 'ping 192.168.10.50');
  },

  'srwe-05-choose-the-root'(net) {
    console_(net, 'PC-B', 'S2');
    ios(net, 'S2', 'configure terminal', 'spanning-tree vlan 1 root primary', 'end');
    ios(net, 'S3', 'configure terminal', 'spanning-tree vlan 1 root secondary', 'end');
    settle(net);
    net.exec('PC-A', 'ping 192.168.1.11');
  },

  'field-03-guard-the-edge'(net) {
    console_(net, 'PC-A', 'S1');
    ios(net, 'S1', 'configure terminal', 'interface f0/1', 'spanning-tree portfast', 'spanning-tree bpduguard enable', 'end');
    const desk = () => net.cables.find(c => [c.a, c.b].some(x => x.dev === 'S1' && x.port === 'F0/1'));
    net.remove(desk()); net.plug('cross', 'ROGUE F0/1', 'S1 F0/1'); settle(net);
    net.tick(1000);
    net.remove(desk()); net.plug('straight', 'PC-A NIC', 'S1 F0/1');
    ios(net, 'S1', 'configure terminal', 'interface f0/1', 'shutdown', 'no shutdown', 'end');
    settle(net);
    net.exec('PC-A', 'ping 192.168.1.50');
  },

  'field-06-a-gateway-that-survives'(net) {
    console_(net, 'PC-A', 'R1');
    ios(net, 'R1', 'configure terminal', 'interface g0/0/0', 'standby 1 ip 192.168.1.1', 'standby 1 priority 110', 'standby 1 preempt', 'end');
    ios(net, 'R2', 'configure terminal', 'interface g0/0/0', 'standby 1 ip 192.168.1.1', 'end');
    settle(net);
    net.exec('PC-A', 'ping 192.168.50.50');
    ios(net, 'R1', 'configure terminal', 'interface g0/0/0', 'shutdown', 'end');
    settle(net);
    net.exec('PC-A', 'ping 192.168.50.50');
  },

  'itn-16-lock-the-router-down'(net) {
    console_(net, 'ADMIN-PC', 'R1');
    ios(net, 'R1', 'configure terminal', 'ip domain name lab.local', 'username admin secret S3cure-pass', 'crypto key generate rsa modulus 2048', 'line vty 0 4', 'login local', 'end');
    settle(net);
    net.exec('ADMIN-PC', 'ssh admin@192.168.1.1');
    net.exec('ADMIN-PC', 'S3cure-pass');
    ios(net, 'R1', 'configure terminal', 'access-list 10 permit 192.168.1.0 0.0.0.255', 'line vty 0 4', 'transport input ssh', 'access-class 10 in', 'end');
    net.exec('GUEST', 'ssh admin@192.168.2.1');
    net.exec('GUEST', 'ping 192.168.2.1');
  },

  'srwe-06-a-routed-bundle'(net) {
    console_(net, 'PC-A', 'MLS1');
    for (const [sw, ip] of [['MLS1', '10.0.0.1'], ['MLS2', '10.0.0.2']]) ios(net, sw, 'configure terminal', 'interface range g1/0/1 - 2', 'no switchport', 'channel-group 1 mode active', 'exit', 'interface port-channel 1', `ip address ${ip} 255.255.255.252`, 'no shutdown', 'end');
    settle(net);
    net.exec('PC-A', 'ping 192.168.20.10');
  },

  'itn-12-two-networks-in-ipv6'(net) {
    console_(net, 'PC-A', 'R1');
    ios(net, 'R1', 'configure terminal', 'ipv6 unicast-routing', 'interface g0/0/0', 'ipv6 address 2001:db8:1::1/64', 'no shutdown', 'exit', 'interface g0/0/1', 'ipv6 address 2001:db8:2::1/64', 'no shutdown', 'end');
    settle(net);
    net.exec('PC-A', 'ping 2001:db8:2::50');
  },

  'field-08-ipv6-static-routes'(net) {
    console_(net, 'PC-A', 'R1');
    ios(net, 'R1', 'configure terminal', 'ipv6 route 2001:db8:2::/64 2001:db8:12::2', 'end');
    ios(net, 'R2', 'configure terminal', 'ipv6 route 2001:db8:1::/64 2001:db8:12::1', 'end');
    settle(net);
    net.exec('PC-A', 'ping 2001:db8:2::10');
  },

  'ensa-02-ospfv3'(net) {
    console_(net, 'PC-A', 'R1');
    for (const [r, id] of [['R1', '1.1.1.1'], ['R2', '2.2.2.2']]) ios(net, r, 'configure terminal', 'ipv6 router ospf 1', `router-id ${id}`, 'exit', 'interface g0/0/0', 'ipv6 ospf 1 area 0', 'exit', 'interface g0/0/1', 'ipv6 ospf 1 area 0', 'end');
    settle(net);
    net.exec('PC-A', 'ping 2001:db8:2::10');
  },

  'srwe-03-router-on-a-stick'(net) {
    net.exec('PC-ENG', 'ping 192.168.10.10'); // it fails; that is the point
    console_(net, 'LAPTOP', 'R1');
    ios(net, 'R1', 'configure terminal', 'interface g0/0/1.20', 'encapsulation dot1q 20', 'end');
    settle(net);
  },
};
