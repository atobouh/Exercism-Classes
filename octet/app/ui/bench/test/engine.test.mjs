// Runs the engine with no page: `node app/ui/bench/test/engine.test.mjs`
import { createNetwork } from '../engine.js';
import { parse6, show6, eui64 } from '../ipv6.js';
import assert from 'node:assert/strict';

const office = {
  devices: [
    { id: 'R1', model: 'ISR4321' },
    { id: 'S1', model: 'WS-C2960+24TC-L' },
    { id: 'PC-A', model: 'PC', ip: '192.168.10.10', mask: '255.255.255.0', gateway: '192.168.10.1' },
    { id: 'PC-B', model: 'PC' },
  ],
  tasks: [
    { text: 'console', check: { console: 'R1' } },
    { text: 'address', check: { address: { device: 'R1', iface: 'g0/0/0', ip: '192.168.10.1', mask: '255.255.255.0', up: true } } },
    { text: 'ping', check: { pinged: { from: 'PC-B', to: '192.168.10.1' } } },
  ],
};
const run = (net, dev, lines) => lines.forEach(l => net.exec(dev, l));
const last = (net, dev) => net.session(dev).lines.slice(-1)[0].text;

{
  const net = createNetwork(office, { booted: true });
  assert.throws(() => net.plug('console', 'PC-A NIC', 'R1 CON'), /misfit/);
  net.plug('console', 'PC-A COM1', 'R1 CON');
  assert.equal(net.consoleFrom('R1'), 'PC-A');
  net.plug('straight', 'R1 G0/0/0', 'S1 G0/1');
  net.plug('straight', 'PC-A NIC', 'S1 F0/1');
  net.plug('straight', 'PC-B NIC', 'S1 F0/2');
  assert.throws(() => net.plug('straight', 'PC-B NIC', 'S1 F0/3'), /taken/);
  net.tick(100);
  assert.equal(net.ifStatus('R1', 'GigabitEthernet0/0/0')[0], 'administratively down', 'router ports start shut down');
  run(net, 'R1', ['en', 'conf t', 'int g0/0/0', 'ip add 192.168.10.1 255.255.255.0', 'no shut', 'end']);
  net.tick(100);
  assert.equal(net.stpState('S1', 'GigabitEthernet0/1'), 'listening');
  net.setPC('PC-B', { ip: '192.168.10.11', mask: '255.255.255.0', gateway: '192.168.10.1' });
  net.exec('PC-B', 'ping 192.168.10.1');
  assert.match(last(net, 'PC-B'), /Destination host unreachable/, 'spanning tree still blocking: ARP gets no answer');
  net.tick(31000);
  assert.equal(net.stpState('S1', 'FastEthernet0/2'), 'forwarding');
  net.exec('PC-B', 'ping 192.168.10.1');
  assert.match(last(net, 'PC-B'), /Reply from 192\.168\.10\.1: bytes=32/);
  net.exec('R1', 'show cdp neighbors');
  assert.match(last(net, 'R1'), /S1\s+Gig 0\/0\/0/);
  net.exec('S1', 'show mac address-table');
  assert.match(last(net, 'S1'), /Fa0\/2/);
  net.markOpened('R1');
  assert.deepEqual(net.tasks().map(t => t.done), [true, true, true]);
  // the console behaves like IOS
  net.exec('R1', 'sh ip intt br');
  assert.match(last(net, 'R1'), /\^\n% Invalid input detected/);
  net.exec('R1', 'co');
  assert.match(last(net, 'R1'), /Ambiguous/);
  // and a saved bench comes back the same
  const s = net.snapshot(), again = createNetwork(office, { booted: true });
  again.restore(s); again.tick(31000);
  again.exec('PC-B', 'ping 192.168.10.1');
  assert.match(last(again, 'PC-B'), /Reply from 192\.168\.10\.1: bytes=32/);
}

{ // router-on-a-stick, with the tag fault fixed from the console
  const lab = {
    booted: true,
    devices: [
      { id: 'R1', model: 'ISR4321', config: 'interface g0/0/1\n no shutdown\ninterface g0/0/1.10\n encapsulation dot1q 10\n ip address 192.168.10.1 255.255.255.0\ninterface g0/0/1.20\n encapsulation dot1q 30\n ip address 192.168.20.1 255.255.255.0' },
      { id: 'S1', model: 'WS-C2960+24TC-L', config: 'vlan 10\nvlan 20\ninterface fa0/5\n switchport access vlan 10\n spanning-tree portfast\ninterface fa0/6\n switchport access vlan 20\n spanning-tree portfast\ninterface g0/1\n switchport mode trunk' },
      { id: 'SALES', model: 'PC', ip: '192.168.10.10', mask: '255.255.255.0', gateway: '192.168.10.1' },
      { id: 'ENG', model: 'PC', ip: '192.168.20.10', mask: '255.255.255.0', gateway: '192.168.20.1' },
    ],
    cables: [{ a: 'R1 G0/0/1', b: 'S1 G0/1' }, { a: 'SALES NIC', b: 'S1 F0/5' }, { a: 'ENG NIC', b: 'S1 F0/6' }],
    tasks: [{ text: 'ENG reaches SALES', check: { reach: { from: 'ENG', to: '192.168.10.10' } } }],
  };
  const net = createNetwork(lab);
  net.tick(31000);
  net.exec('SALES', 'ping 192.168.10.1');
  assert.match(last(net, 'SALES'), /Reply from 192\.168\.10\.1: bytes=32/, 'VLAN 10 works through its subinterface');
  net.exec('ENG', 'ping 192.168.10.10');
  assert.match(last(net, 'ENG'), /Request timed out|unreachable/, 'VLAN 20 is tagged 30 on R1');
  assert.equal(net.tasks()[0].done, false, 'the .20 tag is wrong');
  run(net, 'R1', ['en', 'conf t', 'int g0/0/1.20', 'encap dot1q 20', 'end']);
  net.tick(100);
  assert.equal(net.tasks()[0].done, true);
  net.exec('R1', 'show running-config interface g0/0/1.20');
  assert.match(last(net, 'R1'), /encapsulation dot1Q 20/);
}

{ // a serial link needs a clock rate on the DCE end
  const net = createNetwork({ booted: true, devices: [{ id: 'R1', model: 'ISR4321' }, { id: 'ISP', model: 'ISR4321', config: 'interface s0/1/0\n ip address 10.0.0.2 255.255.255.252\n no shutdown' }] });
  net.plug('serial', 'R1 S0/1/0', 'ISP S0/1/0');
  run(net, 'R1', ['en', 'conf t', 'int s0/1/0', 'ip add 10.0.0.1 255.255.255.252', 'no shut', 'end']);
  net.tick(100);
  assert.equal(net.ifStatus('R1', 'Serial0/1/0')[1], 'down', 'no clock yet');
  run(net, 'R1', ['conf t', 'int s0/1/0', 'clock rate 64000', 'end']);
  net.tick(100);
  assert.equal(net.ifStatus('R1', 'Serial0/1/0')[1], 'up');
  net.exec('R1', 'ping 10.0.0.2');
  assert.match(last(net, 'R1'), /Success rate is (80|100) percent/);
}
// A command in the wrong mode gets the IOS error, then a tip.
{
  const net = createNetwork(office, { booted: true });
  net.exec('R1', 'conf t');
  const ls = net.session('R1').lines.slice(-2);
  assert.match(ls[0].text, /% Invalid input detected/);
  assert.equal(ls[1].cls, 'tip');
  assert.match(ls[1].text, /enable/);
  run(net, 'R1', ['enable', 'conf t', 'show ip interface brief']);
  assert.match(last(net, 'R1'), /`do show ip interface brief`/);
  const quiet = createNetwork(office, { booted: true, tips: false });
  quiet.exec('R1', 'conf t');
  assert.match(last(quiet, 'R1'), /% Invalid input detected/);
}
// An open lab: devices come and go, and a saved bench brings them back.
{
  const net = createNetwork({ booted: true, devices: [] });
  const a = net.addDevice({ model: 'PC', x: 100, y: 100 }), b = net.addDevice({ model: 'PC' }), s = net.addDevice({ model: 'WS-C2960+24TC-L' });
  assert.deepEqual([a.id, b.id, s.id], ['PC-1', 'PC-2', 'S1']);
  assert.throws(() => net.addDevice({ id: 'S1', model: 'PC' }), /already/);
  assert.throws(() => net.addDevice({ model: 'Nope' }), /unknown model/);
  net.plug('straight', 'PC-1 NIC', 'S1 F0/1');
  net.plug('straight', 'PC-2 NIC', 'S1 F0/2');
  net.setPC('PC-1', { ip: '10.0.0.1', mask: '255.255.255.0' });
  net.setPC('PC-2', { ip: '10.0.0.2', mask: '255.255.255.0' });
  net.tick(3000); net.tick(31000); // the new switch boots, then spanning tree
  net.exec('PC-1', 'ping 10.0.0.2');
  assert.match(last(net, 'PC-1'), /Reply from 10\.0\.0\.2/);
  net.renameDevice('PC-2', 'LAPTOP');
  assert.equal(net.device('LAPTOP').hostname, 'LAPTOP');
  assert.equal(net.cables.filter(c => c.a.dev === 'LAPTOP' || c.b.dev === 'LAPTOP').length, 1, 'cables follow a rename');
  assert.equal(net.addDevice({ model: 'PC' }).id, 'PC-2', 'a freed name is reused');
  const copy = net.copyDevice('PC-1');
  assert.equal(copy.id, 'PC-3');
  assert.equal(copy.ip, '10.0.0.1', 'a copy keeps the settings');
  assert.notEqual(copy.ifs.FastEthernet0.mac, net.device('PC-1').ifs.FastEthernet0.mac, 'but has its own MAC');
  net.removeDevice('PC-3');
  const saved = net.snapshot();
  assert.equal(saved.devices.find(d => d.id === 'S1').model, 'WS-C2960+24TC-L');
  net.removeDevice('S1');
  assert.equal(net.device('S1'), undefined);
  assert.equal(net.cables.length, 0, 'removing a device unplugs it');
  const lab = { devices: [], tasks: [{ text: 'gone', check: { pc: { device: 'S9', ip: '1.1.1.1' } } }] };
  assert.equal(createNetwork(lab).tasks()[0].done, false, 'a task about a missing device is just not done');
  const again = createNetwork({ booted: true, devices: [] });
  again.restore(saved); again.tick(3000); again.tick(31000);
  assert.deepEqual(again.devices.map(d => d.id), ['PC-1', 'LAPTOP', 'S1', 'PC-2']);
  again.exec('PC-1', 'ping 10.0.0.2');
  assert.match(last(again, 'PC-1'), /Reply from 10\.0\.0\.2/);
}
// The other Cisco models behave like their kind, with their own port names.
{
  const lab = {
    booted: true,
    devices: [
      { id: 'R1', model: 'CISCO2911', config: 'interface g0/0\n ip address 10.1.1.1 255.255.255.0\n no shutdown\ninterface g0/2\n ip address 10.2.2.1 255.255.255.0\n no shutdown' },
      { id: 'S1', model: 'WS-C2960X-24TS-L', config: 'vlan 10\ninterface g1/0/5\n switchport access vlan 10\n spanning-tree portfast\ninterface g1/0/1\n switchport access vlan 10' },
      { id: 'S2', model: 'WS-C2960-48TT-L', config: 'interface fa0/48\n spanning-tree portfast' },
      { id: 'SRV', model: 'Server', ip: '10.1.1.10', mask: '255.255.255.0', gateway: '10.1.1.1' },
      { id: 'LAP', model: 'Laptop', ip: '10.2.2.20', mask: '255.255.255.0', gateway: '10.2.2.1' },
    ],
    cables: [{ a: 'R1 G0/0', b: 'S1 G1/0/1' }, { a: 'SRV NIC', b: 'S1 G1/0/5' }, { a: 'R1 G0/2', b: 'S2 G0/1' }, { a: 'LAP NIC', b: 'S2 F0/48' }],
  };
  const net = createNetwork(lab);
  net.tick(31000);
  net.exec('LAP', 'ping 10.1.1.10');
  assert.match(last(net, 'LAP'), /Reply from 10\.1\.1\.10/, 'a laptop on a 2960-48 reaches a server on a 2960-X through a 2911');
  run(net, 'S1', ['en', 'show vlan brief']);
  assert.match(last(net, 'S1'), /10\s+VLAN0010\s+active\s+Gi1\/0\/1, Gi1\/0\/5/);
  run(net, 'R1', ['show version']);
  assert.match(last(net, 'R1'), /C2900 Software/);
  for (const [model, id] of [['CISCO1941', 'R2'], ['ISR4331', 'R3'], ['Printer', 'Printer-1'], ['Laptop', 'Laptop-1']]) assert.equal(net.addDevice({ model }).id, id);
}
// An ISR G2 ships with empty slots: serial ports need a HWIC-2T, inserted
// with the power off, like the real router.
{
  const net = createNetwork({ booted: true, devices: [{ id: 'R1', model: 'CISCO1941' }, { id: 'R2', model: 'ISR4321' }] });
  assert.throws(() => net.plug('serial', 'R1 S0/0/0', 'R2 S0/1/0'), /no port/);
  assert.throws(() => net.insertModule('R1', 'EHWIC0', 'HWIC-2T'), /off first/);
  assert.throws(() => net.insertModule('R1', 'EHWIC0', 'NIM-2T'), /doesn't fit/);
  net.setPower('R1', false);
  net.insertModule('R1', 'EHWIC0', 'HWIC-2T');
  net.setPower('R1', true);
  net.tick(3000);
  net.plug('serial', 'R2 S0/1/0', 'R1 S0/0/0');
  run(net, 'R1', ['en', 'conf t', 'int s0/0/0', 'ip add 10.0.0.1 255.255.255.252', 'no shut', 'end']);
  run(net, 'R2', ['en', 'conf t', 'int s0/1/0', 'ip add 10.0.0.2 255.255.255.252', 'clock rate 64000', 'no shut', 'end']);
  net.tick(100);
  net.exec('R1', 'ping 10.0.0.2');
  assert.match(last(net, 'R1'), /Success rate is (80|100) percent/);
  net.exec('R1', 'show controllers s0/0/0');
  assert.match(last(net, 'R1'), /Hardware is GT96K Serial\nDTE/);
  const again = createNetwork({ booted: true, devices: [{ id: 'R1', model: 'CISCO1941' }, { id: 'R2', model: 'ISR4321' }] });
  again.restore(net.snapshot());
  assert.equal(again.device('R1').modules.EHWIC0, 'HWIC-2T', 'cards are saved with the bench');
  net.setPower('R1', false); net.removeModule('R1', 'EHWIC0');
  assert.equal(net.cables.length, 0, 'pulling the card unplugs its cable');
  assert.equal(net.device('R1').ifs['Serial0/0/0'], undefined);
}

// Fiber needs a transceiver at both ends, of the fiber's own kind.
{
  const net = createNetwork({ booted: true, devices: [{ id: 'S1', model: 'WS-C3560-24PS' }, { id: 'S2', model: 'WS-C2960X-24TS-L' }] });
  assert.throws(() => net.plug('fiber', 'S1 G0/1', 'S2 G1/0/25'), /nosfp/);
  net.insertSfp('S1', 'G0/1', 'GLC-SX-MMD'); net.insertSfp('S2', 'G1/0/25', 'GLC-LH-SMD');
  const c = net.plug('fiber', 'S1 G0/1', 'S2 G1/0/25');
  net.tick(100);
  assert.equal(net.ifStatus('S1', 'GigabitEthernet0/1')[0], 'down', 'an LX optic on multimode fiber: no link');
  assert.throws(() => net.removeSfp('S2', 'G1/0/25'), /Unplug the fiber first/);
  net.remove(c); net.removeSfp('S2', 'G1/0/25'); net.insertSfp('S2', 'G1/0/25', 'GLC-SX-MMD');
  net.plug('fiber', 'S1 G0/1', 'S2 G1/0/25');
  net.tick(100);
  assert.equal(net.ifStatus('S1', 'GigabitEthernet0/1')[0], 'up');
  run(net, 'S1', ['en', 'show interfaces status']);
  assert.match(last(net, 'S1'), /Gi0\/1.*connected.*1000BaseSX SFP/);
  assert.match(last(net, 'S1'), /Gi0\/2.*notconnect.*Not Present/);
}

// A USB console cable reaches the console like the rollover does.
{
  const net = createNetwork({ booted: true, devices: [{ id: 'S1', model: 'WS-C3650-24PS' }, { id: 'LAP', model: 'Laptop' }] });
  assert.throws(() => net.plug('usb', 'LAP USB', 'S1 CON'), /misfit/);
  net.plug('usb', 'LAP USB', 'S1 USB');
  assert.equal(net.consoleFrom('S1'), 'LAP');
}

// A hub repeats every frame to every port: no VLANs, no spanning tree.
{
  const lab = { booted: true, devices: [{ id: 'H', model: 'Hub' }, { id: 'A', model: 'PC', ip: '10.0.0.1', mask: '255.255.255.0' }, { id: 'B', model: 'PC', ip: '10.0.0.2', mask: '255.255.255.0' }, { id: 'S1', model: 'WS-C2960-24TT-L', config: 'interface fa0/1\n spanning-tree portfast' }, { id: 'C', model: 'PC', ip: '10.0.0.3', mask: '255.255.255.0' }],
    cables: [{ a: 'A NIC', b: 'H P0' }, { a: 'B NIC', b: 'H P1' }, { a: 'S1 F0/1', b: 'H P2', type: 'cross' }, { a: 'C NIC', b: 'S1 F0/2' }] };
  const net = createNetwork(lab);
  net.tick(100);
  net.exec('A', 'ping 10.0.0.2');
  assert.match(last(net, 'A'), /Reply from 10\.0\.0\.2/, 'straight through the hub, no waiting');
  net.tick(31000);
  net.exec('A', 'ping 10.0.0.3');
  assert.match(last(net, 'A'), /Reply from 10\.0\.0\.3/, 'through the hub and a switch');
  assert.equal(net.addDevice({ model: 'Hub' }).id, 'Hub-1');
}

// A layer 3 switch routes between its VLANs once `ip routing` is on, and a
// routed port (`no switchport`) takes an address like a router's.
{
  const lab = {
    booted: true,
    devices: [
      { id: 'MLS', model: 'WS-C3650-24PS', config: 'vlan 10\nvlan 20\ninterface g1/0/1\n switchport access vlan 10\n spanning-tree portfast\ninterface g1/0/2\n switchport access vlan 20\n spanning-tree portfast\ninterface vlan 10\n ip address 192.168.10.1 255.255.255.0\n no shutdown\ninterface vlan 20\n ip address 192.168.20.1 255.255.255.0\n no shutdown\ninterface g1/0/24\n no switchport\n ip address 10.0.0.1 255.255.255.252' },
      { id: 'R1', model: 'ISR4331', config: 'interface g0/0/1\n ip address 10.0.0.2 255.255.255.252\n no shutdown\nip route 192.168.0.0 255.255.0.0 10.0.0.1' },
      { id: 'A', model: 'PC', ip: '192.168.10.10', mask: '255.255.255.0', gateway: '192.168.10.1' },
      { id: 'B', model: 'PC', ip: '192.168.20.10', mask: '255.255.255.0', gateway: '192.168.20.1' },
    ],
    cables: [{ a: 'A NIC', b: 'MLS G1/0/1' }, { a: 'B NIC', b: 'MLS G1/0/2' }, { a: 'MLS G1/0/24', b: 'R1 G0/0/1' }],
  };
  const net = createNetwork(lab);
  net.tick(100);
  net.exec('A', 'ping 192.168.20.10');
  assert.match(last(net, 'A'), /Request timed out|unreachable/, 'no ip routing yet');
  run(net, 'MLS', ['en', 'conf t', 'ip routing', 'end']);
  net.exec('A', 'ping 192.168.20.10');
  assert.match(last(net, 'A'), /Reply from 192\.168\.20\.10/, 'routed between VLANs');
  net.exec('B', 'ping 10.0.0.2');
  assert.match(last(net, 'B'), /Reply from 10\.0\.0\.2/, 'out the routed port to the router');
  run(net, 'MLS', ['show ip route']);
  assert.match(last(net, 'MLS'), /C\s+10\.0\.0\.0\/30 is directly connected, GigabitEthernet1\/0\/24/);
  run(net, 'MLS', ['show running-config']);
  assert.match(last(net, 'MLS'), /ip routing/);
  assert.match(last(net, 'MLS'), /interface GigabitEthernet1\/0\/24\n no switchport\n ip address 10\.0\.0\.1/);
  run(net, 'MLS', ['show interfaces status']);
  assert.match(last(net, 'MLS'), /Gi1\/0\/24.*routed/);
  const l2 = createNetwork({ devices: [{ id: 'S', model: 'WS-C2960-24TT-L' }], booted: true });
  run(l2, 'S', ['en', 'conf t', 'ip routing']);
  assert.match(last(l2, 'S'), /Invalid input/, 'a 2960 has no ip routing');
}

// Simulation: a ping frame by frame, and where it stops when it can't.
{
  const stick = () => createNetwork({
    booted: true,
    devices: [
      { id: 'R1', model: 'ISR4321', config: 'interface g0/0/1\n no shutdown\ninterface g0/0/1.10\n encapsulation dot1q 10\n ip address 192.168.10.1 255.255.255.0\ninterface g0/0/1.20\n encapsulation dot1q 20\n ip address 192.168.20.1 255.255.255.0' },
      { id: 'S1', model: 'WS-C2960+24TC-L', config: 'vlan 10\nvlan 20\ninterface f0/1\n switchport access vlan 10\n spanning-tree portfast\ninterface f0/2\n switchport access vlan 20\n spanning-tree portfast\ninterface g0/1\n switchport mode trunk' },
      { id: 'A', model: 'PC', ip: '192.168.10.10', mask: '255.255.255.0', gateway: '192.168.10.1' },
      { id: 'B', model: 'PC', ip: '192.168.20.10', mask: '255.255.255.0', gateway: '192.168.20.1' },
    ],
    cables: [{ a: 'A NIC', b: 'S1 F0/1' }, { a: 'B NIC', b: 'S1 F0/2' }, { a: 'R1 G0/0/1', b: 'S1 G0/1' }],
  });
  let net = stick();
  const sim = net.simulate('A', '192.168.20.10');
  assert.equal(sim.ok, true, sim.fail && sim.fail.reason);
  const kinds = [...new Set(sim.frames.map(f => f.kind))];
  assert.deepEqual(kinds, ['arp', 'arp-reply', 'icmp', 'reply'], 'ARP, its reply, the request and the echo reply');
  const tagged = sim.frames.find(f => f.kind === 'icmp' && f.from.dev === 'S1');
  assert.equal(tagged.pdu.eth.vlan, 10, 'tagged for VLAN 10 on the trunk to the router');
  assert.equal(sim.frames.find(f => f.kind === 'icmp' && f.from.dev === 'R1').pdu.eth.vlan, 20, 'and back down in VLAN 20');
  assert.equal(sim.frames.find(f => f.kind === 'icmp' && f.to.dev === 'B').pdu.ip.ttl, 127, 'the router took one off the TTL');
  assert.ok(sim.events.some(e => /floods the broadcast/.test(e.text)));
  assert.deepEqual(net.device('A').arp, {}, 'simulating changes nothing');
  net.ping('A', '192.168.20.10');
  assert.ok(net.device('A').arp['192.168.10.1'], 'the real ping fills the ARP table');
  assert.ok(!net.simulate('A', '192.168.20.10').frames.some(f => f.kind === 'arp' && f.from.dev === 'A'), 'and the next one needs no ARP from A');

  const why = (net, from, to) => { const s = net.simulate(from, to); assert.equal(s.ok, false); return s.fail.reason; };
  net = stick(); run(net, 'S1', ['en', 'conf t', 'int g0/1', 'switchport trunk allowed vlan 20', 'end']);
  assert.match(why(net, 'A', '192.168.20.10'), /VLAN 10 isn't allowed on the trunk S1 Gi0\/1/);
  run(net, 'S1', ['show interfaces trunk']);
  assert.match(last(net, 'S1'), /Gi0\/1\s+20\n/);
  run(net, 'S1', ['conf t', 'int g0/1', 'switchport trunk allowed vlan add 10', 'end']);
  assert.equal(net.simulate('A', '192.168.20.10').ok, true, 'allowed again');

  net = stick(); run(net, 'S1', ['en', 'conf t', 'int f0/1', 'switchport access vlan 20', 'end']);
  assert.match(why(net, 'A', '192.168.20.10'), /VLAN|subinterface/);
  net = stick(); run(net, 'R1', ['en', 'conf t', 'no ip route 0.0.0.0 0.0.0.0 1.1.1.1', 'end']);
  assert.match(why(net, 'A', '10.9.9.9'), /R1 has no route to 10\.9\.9\.9/);
  net = stick(); net.setPC('A', { ip: '192.168.10.10', mask: '255.255.255.0' });
  assert.match(why(net, 'A', '192.168.20.10'), /no default gateway/);
  net = stick(); run(net, 'R1', ['en', 'conf t', 'int g0/0/1', 'shutdown', 'end']);
  assert.match(why(net, 'A', '192.168.20.10'), /R1 Gi0\/0\/1 is shut down/);
  net = stick(); run(net, 'R1', ['en', 'conf t', 'int g0/0/1.20', 'encapsulation dot1q 30', 'end']);
  assert.match(why(net, 'B', '192.168.20.1'), /VLAN 20.*dot1Q 30|no subinterface/);

  // fiber with the wrong transceiver: no light, no link
  const fib = createNetwork({ booted: true, devices: [
    { id: 'S1', model: 'WS-C2960+24TC-L', sfp: { 'G0/1s': 'GLC-SX-MMD' }, config: 'interface f0/1\n spanning-tree portfast' },
    { id: 'S2', model: 'WS-C2960+24TC-L', sfp: { 'G0/1s': 'GLC-LH-SMD' }, config: 'interface f0/1\n spanning-tree portfast' },
    { id: 'A', model: 'PC', ip: '10.0.0.1', mask: '255.255.255.0' }, { id: 'B', model: 'PC', ip: '10.0.0.2', mask: '255.255.255.0' },
  ], cables: [{ a: 'A NIC', b: 'S1 F0/1' }, { a: 'B NIC', b: 'S2 F0/1' }, { type: 'fiber', a: 'S1 G0/1s', b: 'S2 G0/1s' }] });
  assert.match(why(fib, 'A', '10.0.0.2'), /wrong transceiver/);

  // a hub repeats everything, and spanning tree that hasn't finished stops frames
  const hub = createNetwork({ devices: [
    { id: 'H', model: 'Hub' }, { id: 'S', model: 'WS-C2960-24TT-L' },
    { id: 'A', model: 'PC', ip: '10.0.0.1', mask: '255.255.255.0' }, { id: 'B', model: 'PC', ip: '10.0.0.2', mask: '255.255.255.0' }, { id: 'C', model: 'PC', ip: '10.0.0.3', mask: '255.255.255.0' },
  ], cables: [{ a: 'A NIC', b: 'H P0' }, { a: 'B NIC', b: 'H P1' }, { a: 'H P2', b: 'S F0/1' }, { a: 'C NIC', b: 'S F0/2' }] });
  hub.tick(3000);
  const hs = hub.simulate('A', '10.0.0.2');
  assert.equal(hs.ok, true);
  assert.ok(!hs.frames.some(f => f.to.dev === 'S'), 'the switch port is still listening: nothing crosses it');
  assert.match(why(hub, 'A', '10.0.0.3'), /Spanning tree is still (listening|learning) on S Fa0\/1/);
  hub.tick(31000);
  assert.ok(hub.simulate('A', '10.0.0.2').frames.some(f => f.kind === 'arp' && f.to.dev === 'S'), 'then the hub repeats the broadcast toward the switch too');
  assert.equal(hub.simulate('A', '10.0.0.3').ok, true);
}

// Enterprise: OSPF, DHCP with a relay, ACLs, NAT, loopbacks, Wi-Fi.
{
  const ent = () => createNetwork({ booted: true, devices: [
    { id: 'R1', model: 'ISR4331', config: 'interface loopback 0\n ip address 1.1.1.1 255.255.255.255\ninterface g0/0/0\n ip address 10.0.12.1 255.255.255.252\n no shutdown\ninterface g0/0/1\n ip address 192.168.10.1 255.255.255.0\n no shutdown\n ip helper-address 10.0.12.2\nrouter ospf 1\n network 10.0.12.0 0.0.0.3 area 0\n network 192.168.10.0 0.0.0.255 area 0\n passive-interface g0/0/1' },
    { id: 'R2', model: 'C8300-1N1S-6T', config: 'interface g0/0/0\n ip address 10.0.12.2 255.255.255.252\n no shutdown\n ip nat inside\ninterface g0/0/4\n ip address 209.165.200.225 255.255.255.248\n no shutdown\n ip nat outside\nip dhcp excluded-address 192.168.10.1 192.168.10.20\nip dhcp pool LAN10\n network 192.168.10.0 255.255.255.0\n default-router 192.168.10.1\n dns-server 8.8.8.8\naccess-list 1 permit 192.168.10.0 0.0.0.255\nip nat inside source list 1 interface g0/0/4 overload\nip route 0.0.0.0 0.0.0.0 209.165.200.230\nrouter ospf 1\n network 10.0.12.0 0.0.0.3 area 0\n default-information originate' },
    { id: 'ISP', model: 'ASR1001-X', sfp: { 'G0/0/0': 'GLC-SX-MMD' }, config: 'interface g0/0/0\n ip address 209.165.200.230 255.255.255.248\n no shutdown\ninterface loopback 0\n ip address 8.8.8.8 255.255.255.255' },
    { id: 'S1', model: 'C9200L-24T-4G', config: 'interface g1/0/1\n spanning-tree portfast\ninterface g1/0/2\n spanning-tree portfast\ninterface g1/0/24\n spanning-tree portfast' },
    { id: 'AP1', model: 'C9120AXI', wifi: { ssid: 'OFFICE', key: 'cisco12345' } },
    { id: 'A', model: 'PC', dhcp: true },
    { id: 'T', model: 'Tablet', dhcp: true, wifi: { ssid: 'OFFICE', key: 'cisco12345' } },
  ], cables: [{ a: 'R1 G0/0/0', b: 'R2 G0/0/0' }, { a: 'R1 G0/0/1', b: 'S1 G1/0/24' }, { a: 'A NIC', b: 'S1 G1/0/1' }, { a: 'AP1 G0', b: 'S1 G1/0/2' }] });
  let net = ent();
  // the ISP link is fiber: give R2's combo port a transceiver and cable it
  net.insertSfp('R2', 'G0/0/4s', 'GLC-SX-MMD'); net.plug('fiber', 'R2 G0/0/4s', 'ISP G0/0/0'); net.tick(600);
  const A = net.device('A'), T = net.device('T');
  assert.equal(A.ip, '192.168.10.21', 'DHCP through the relay, after the excluded addresses');
  assert.equal(A.pcgw, '192.168.10.1');
  assert.ok(T.ip && T.ip.startsWith('192.168.10.'), 'the tablet joined OFFICE and got an address too');
  assert.deepEqual(net.wireless(), [{ client: 'T', ap: 'AP1' }]);
  run(net, 'R1', ['en', 'show ip ospf neighbor']);
  assert.match(last(net, 'R1'), /FULL\//);
  run(net, 'R1', ['show ip route']);
  assert.match(last(net, 'R1'), /O\*E2\s+0\.0\.0\.0\/0 \[110\/1\] via 10\.0\.12\.2/);
  assert.match(last(net, 'R1'), /1\.0\.0\.0\/32 is subnetted, 1 subnets\nC\s+1\.1\.1\.1 is directly connected, Loopback0/);
  net.exec('A', 'ping 8.8.8.8');
  assert.match(last(net, 'A'), /Reply from 8\.8\.8\.8/, 'out through PAT and back');
  net.exec('T', 'ping 8.8.8.8');
  assert.match(last(net, 'T'), /Reply from 8\.8\.8\.8/, 'and over Wi-Fi');
  run(net, 'R2', ['en', 'show ip nat translations']);
  assert.match(last(net, 'R2'), /icmp 209\.165\.200\.225:\d+\s+192\.168\.10\.21:\d+/);
  run(net, 'R2', ['show ip dhcp binding']);
  assert.match(last(net, 'R2'), /192\.168\.10\.21/);

  // the simulation shows NAT and the relay
  const sm = net.simulate('A', '8.8.8.8');
  assert.equal(sm.ok, true);
  assert.ok(sm.events.some(e => /translates the source 192\.168\.10\.21 to 209\.165\.200\.225/.test(e.text)));
  assert.ok(sm.events.some(e => /OSPF route/.test(e.text)));
  const dh = net.simulateDhcp('A');
  assert.equal(dh.ok, true);
  assert.ok(dh.events.some(e => /relays it \(ip helper-address 10\.0\.12\.2\)/.test(e.text)));
  assert.ok(dh.frames.some(f => f.kind === 'dhcp' && f.pdu.dhcp.op === 'Ack'));

  // an extended ACL inbound on R1's LAN side: no pings to 8.8.8.8
  run(net, 'R1', ['conf t', 'ip access-list extended NO-PING', 'deny icmp 192.168.10.0 0.0.0.255 host 8.8.8.8', 'permit ip any any', 'exit', 'int g0/0/1', 'ip access-group NO-PING in', 'end']);
  net.exec('A', 'ping 8.8.8.8');
  assert.match(last(net, 'A'), /Reply from 192\.168\.10\.1: Destination net unreachable/);
  assert.match(net.simulate('A', '8.8.8.8').fail.reason, /Denied by access list NO-PING on R1 Gi0\/0\/1 \(in\): line 10, deny icmp 192\.168\.10\.0 0\.0\.0\.255 host 8\.8\.8\.8/);
  run(net, 'R1', ['show access-lists']);
  assert.match(last(net, 'R1'), /Extended IP access list NO-PING\n    10 deny icmp 192\.168\.10\.0 0\.0\.0\.255 host 8\.8\.8\.8 \(\d+ match/);
  // a standard ACL with only a deny blocks everything: the implicit deny
  run(net, 'R1', ['conf t', 'int g0/0/1', 'no ip access-group NO-PING in', 'exit', 'access-list 5 deny host 192.168.10.99', 'int g0/0/0', 'ip access-group 5 out', 'end']);
  assert.match(net.simulate('A', '8.8.8.8').fail.reason, /implicit deny/);
  run(net, 'R1', ['conf t', 'access-list 5 permit any', 'end']);
  assert.equal(net.simulate('A', '8.8.8.8').ok, true, 'permit any after the deny');
  run(net, 'R1', ['show running-config']);
  assert.match(last(net, 'R1'), /access-list 5 deny 192\.168\.10\.99\naccess-list 5 permit any/);
  assert.match(last(net, 'R1'), /ip access-list extended NO-PING\n deny icmp/);
  assert.match(last(net, 'R1'), /router ospf 1\n passive-interface GigabitEthernet0\/0\/1\n network 10\.0\.12\.0 0\.0\.0\.3 area 0/);

  // everything survives a save and a load
  const again = createNetwork({ booted: true, devices: ['R1', 'R2', 'ISP', 'S1', 'AP1', 'A', 'T'].map(id => ({ id, model: net.device(id).model })) });
  again.restore(net.snapshot()); for (let i = 0; i < 12; i++) again.tick(600);
  run(again, 'R1', ['en', 'show running-config']);
  assert.match(last(again, 'R1'), /ip access-list extended NO-PING/);
  assert.equal(again.simulate('A', '8.8.8.8').ok, true, 'OSPF, NAT, DHCP and the ACLs came back');

  // DHCP with no server: APIPA; a pool too small runs out
  net = ent(); net.tick(600);
  run(net, 'R1', ['en', 'conf t', 'int g0/0/1', 'no ip helper-address', 'end']);
  const B = net.device('A'); net.exec('A', 'ipconfig /release'); B.dhcpTry = 0; net.exec('A', 'ipconfig /renew');
  assert.match(last(net, 'A'), /unable to contact your DHCP server/);
  assert.match(net.simulateDhcp('A').fail.reason, /no DHCP pool for this network and no `ip helper-address`/);

  // static NAT: the outside reaches an inside server by its public address
  const sn = createNetwork({ booted: true, devices: [
    { id: 'R', model: 'ISR4221', config: 'interface g0/0/0\n ip address 192.168.1.1 255.255.255.0\n no shutdown\n ip nat inside\ninterface g0/0/1\n ip address 203.0.113.1 255.255.255.0\n no shutdown\n ip nat outside\nip nat inside source static 192.168.1.10 203.0.113.10' },
    { id: 'WEB', model: 'Server', ip: '192.168.1.10', mask: '255.255.255.0', gateway: '192.168.1.1' },
    { id: 'OUT', model: 'Laptop', ip: '203.0.113.50', mask: '255.255.255.0', gateway: '203.0.113.1' },
  ], cables: [{ type: 'cross', a: 'R G0/0/0', b: 'WEB NIC' }, { type: 'cross', a: 'R G0/0/1', b: 'OUT NIC' }] });
  sn.tick(100);
  sn.exec('OUT', 'ping 203.0.113.10');
  assert.match(last(sn, 'OUT'), /Reply from 203\.0\.113\.10/, 'static NAT both ways');
  run(sn, 'R', ['en', 'show ip nat translations']);
  assert.match(last(sn, 'R'), /---  203\.0\.113\.10\s+192\.168\.1\.10/);

  // Wi-Fi with the wrong key doesn't join
  net = ent(); net.setWifi('T', { ssid: 'OFFICE', key: 'wrongkey99' }); net.tick(600);
  assert.equal(net.apFor('T'), null);
  assert.match(net.simulate('T', '192.168.10.1').fail.reason, /isn't connected to a wireless network|no address from DHCP/);
}
{ // EtherChannel: a spare link is blocked until it's bundled, and bad bundles don't forward
  const trunk = 'interface range g0/1 - 2\n switchport mode trunk';
  const net = createNetwork({
    booted: true,
    devices: [{ id: 'S1', model: 'WS-C2960+24TC-L', config: trunk }, { id: 'S2', model: 'WS-C2960+24TC-L', config: trunk }],
    cables: [{ type: 'cross', a: 'S1 G0/1', b: 'S2 G0/1' }, { type: 'cross', a: 'S1 G0/2', b: 'S2 G0/2' }],
    tasks: [],
  });
  const state = () => ['S1', 'S2'].flatMap(s => ['GigabitEthernet0/1', 'GigabitEthernet0/2'].map(n => net.stpState(s, n)));
  assert.equal(state().filter(x => x === 'blocking').length, 1, 'one end of the spare link blocks');
  const on = (dev, mode) => run(net, dev, ['enable', 'conf t', 'interface range g0/1 - 2', `channel-group 1 mode ${mode}`, 'end']);
  const summary = dev => { run(net, dev, ['show etherchannel summary']); return last(net, dev); };
  on('S1', 'passive'); on('S2', 'passive'); net.tick(1000);
  assert.match(summary('S1'), /Po1\(SD\).*LACP\s+Gi0\/1\(I\) Gi0\/2\(I\)/);
  on('S1', 'active'); net.tick(40000);
  assert.match(summary('S1'), /Po1\(SU\).*Gi0\/1\(P\) Gi0\/2\(P\)/);
  assert.ok(state().every(x => x === 'forwarding'), 'a bundle is one link: nothing to block');
  run(net, 'S1', ['show interfaces trunk']);
  assert.match(last(net, 'S1'), /^Po1 .*trunking/m);
  assert.doesNotMatch(last(net, 'S1'), /^Gi0\/1 /m);
  run(net, 'S1', ['enable', 'conf t', 'interface range g0/1 - 2', 'no channel-group', 'end']);
  on('S1', 'on'); net.tick(1000);
  assert.match(summary('S2'), /Gi0\/1\(s\)/, 'on against LACP is suspended');
}

{ // port security: a second address trips it, and only for real frames
  const net = createNetwork({
    booted: true,
    devices: [{ id: 'S1', model: 'WS-C2960+24TC-L', config: 'interface fa0/1\n switchport mode access\n spanning-tree portfast\n switchport port-security mac-address 0000.1111.2222\n switchport port-security\ninterface fa0/2\n spanning-tree portfast' },
      { id: 'A', model: 'PC', ip: '10.0.0.1', mask: '255.255.255.0' }, { id: 'B', model: 'PC', ip: '10.0.0.2', mask: '255.255.255.0' }],
    cables: [{ a: 'A NIC', b: 'S1 F0/1' }, { a: 'B NIC', b: 'S1 F0/2' }],
    tasks: [{ text: 't', check: { violation: { device: 'S1', iface: 'f0/1' } } }],
  });
  run(net, 'S1', ['enable', 'conf t', 'interface fa0/3', 'switchport port-security']);
  assert.match(last(net, 'S1'), /is a dynamic port/);
  const sim = net.simulate('A', '10.0.0.2');
  assert.equal(sim.ok, false);
  assert.match(sim.fail.reason, /[Pp]ort security|err-disabled/);
  assert.equal(net.ifStatus('S1', 'FastEthernet0/1')[0], 'up', 'simulating changes nothing');
  assert.equal(net.tasks()[0].done, false);
  run(net, 'A', ['ping 10.0.0.2']);
  net.tick(1000);
  assert.deepEqual(net.ifStatus('S1', 'FastEthernet0/1'), ['down', 'down (err-disabled)']);
  assert.equal(net.tasks()[0].done, true);
  run(net, 'S1', ['end', 'show port-security interface f0/1']);
  assert.match(last(net, 'S1'), /Secure-shutdown[\s\S]*Violation Count\s+: 1/);
  const again = createNetwork(net.lab, { booted: true });
  again.restore(net.snapshot()); again.tick(1000);
  assert.equal(again.ifStatus('S1', 'FastEthernet0/1')[1], 'down (err-disabled)', 'a saved bench stays err-disabled');
}

{ // spanning tree: one tree per VLAN, moved by priority, held by root guard
  const sw = (id, config) => ({ id, model: 'WS-C2960+24TC-L', config });
  const trunks = 'vlan 10\ninterface range g0/1 - 2\n switchport mode trunk';
  const net = createNetwork({
    booted: true, devices: [sw('S1', trunks), sw('S2', trunks), sw('S3', trunks)],
    cables: [{ type: 'cross', a: 'S1 G0/1', b: 'S2 G0/1' }, { type: 'cross', a: 'S1 G0/2', b: 'S3 G0/1' }, { type: 'cross', a: 'S2 G0/2', b: 'S3 G0/2' }], tasks: [],
  });
  const stp = (dev, v) => { run(net, dev, ['enable', `show spanning-tree vlan ${v}`]); return last(net, dev); };
  assert.match(stp('S1', 1), /This bridge is the root/);
  assert.match(stp('S3', 1), /Gi0\/2\s+Altn BLK/);
  run(net, 'S3', ['conf t', 'spanning-tree vlan 10 priority 4096', 'end']); net.tick(40000);
  assert.match(stp('S3', 10), /This bridge is the root/);
  assert.match(stp('S1', 1), /This bridge is the root/, 'each VLAN has its own tree');
  run(net, 'S3', ['conf t', 'spanning-tree vlan 10 priority 1000']);
  assert.match(last(net, 'S3'), /increments of 4096/);
  run(net, 'S3', ['end']);
  run(net, 'S1', ['enable', 'conf t', 'int g0/2', 'spanning-tree guard root', 'end']); net.tick(40000);
  assert.match(stp('S1', 10), /Gi0\/2\s+Desg BLK\*.*ROOT_Inc/);
}
{ // HSRP: one virtual gateway, a failover that keeps pings working, and preemption
  const r = (id, ip, extra = '') => ({ id, model: 'ISR4321', config: `interface g0/0/0\n ip address ${ip} 255.255.255.0\n no shutdown\n standby 1 ip 10.0.0.1${extra}` });
  const net = createNetwork({
    booted: true,
    devices: [r('R1', '10.0.0.2', '\n standby 1 priority 110\n standby 1 preempt'), r('R2', '10.0.0.3'), { id: 'S1', model: 'WS-C2960+24TC-L', config: 'interface fa0/1\n spanning-tree portfast' }, { id: 'A', model: 'PC', ip: '10.0.0.10', mask: '255.255.255.0' }],
    cables: [{ a: 'R1 G0/0/0', b: 'S1 G0/1' }, { a: 'R2 G0/0/0', b: 'S1 G0/2' }, { a: 'A NIC', b: 'S1 F0/1' }], tasks: [],
  });
  const brief = d => { run(net, d, ['enable', 'show standby brief']); return last(net, d); };
  net.tick(5000);
  assert.match(brief('R1'), /110 P Active\s+local\s+10\.0\.0\.3/);
  assert.match(brief('R2'), /Standby\s+10\.0\.0\.2\s+local/);
  const ping = () => { run(net, 'A', ['ping 10.0.0.1']); return last(net, 'A'); };
  assert.match(ping(), /Reply from 10\.0\.0\.1|Received = [1-4]/);
  run(net, 'R1', ['conf t', 'int g0/0/0', 'shutdown', 'end']); net.tick(5000);
  assert.match(brief('R2'), /Active\s+local/);
  assert.match(ping(), /Reply from 10\.0\.0\.1|Received = [1-4]/);
  run(net, 'R1', ['conf t', 'int g0/0/0', 'no shutdown', 'end']); net.tick(40000); net.tick(5000);
  assert.match(brief('R1'), /Active\s+local/, 'preempt takes the role back');
}
{ // remote logins: SSH needs keys and a user, passwords are never echoed, access-class refuses
  const net = createNetwork({
    booted: true,
    devices: [{ id: 'R1', model: 'ISR4321', config: 'interface g0/0/0\n ip address 10.0.0.1 255.255.255.0\n no shutdown' }, { id: 'A', model: 'PC', ip: '10.0.0.10', mask: '255.255.255.0' }],
    cables: [{ a: 'A NIC', b: 'R1 G0/0/0' }], tasks: [],
  });
  const a = line => { run(net, 'A', [line]); return net.session('A').lines.slice(-2).map(l => l.text).join('\n'); };
  assert.match(a('ssh bob@10.0.0.1'), /Connection refused/);
  run(net, 'R1', ['enable', 'conf t', 'crypto key generate rsa']);
  assert.match(last(net, 'R1'), /define a domain-name/);
  run(net, 'R1', ['ip domain name x.lab', 'crypto key generate rsa', 'username bob secret Pa55word', 'line vty 0 4', 'login local', 'end']);
  run(net, 'A', ['ssh bob@10.0.0.1']);
  assert.equal(net.prompt('A'), 'Password: ');
  run(net, 'A', ['wrong']);
  assert.match(last(net, 'A'), /Permission denied/);
  run(net, 'A', ['ssh bob@10.0.0.1', 'Pa55word']);
  assert.equal(net.prompt('A'), 'R1>', 'a session on the router');
  assert.ok(!net.session('A').lines.some(l => l.text.includes('Pa55word')), 'the password is not echoed');
  run(net, 'A', ['show ip interface brief']);
  assert.match(last(net, 'A'), /GigabitEthernet0\/0\/0\s+10\.0\.0\.1/);
  run(net, 'A', ['enable']);
  assert.match(last(net, 'A'), /No password set/);
  run(net, 'A', ['exit']);
  assert.equal(net.prompt('A'), 'C:\\>');
  run(net, 'R1', ['conf t', 'access-list 5 deny 10.0.0.10', 'access-list 5 permit any', 'line vty 0 4', 'access-class 5 in', 'end']);
  assert.match(a('ssh bob@10.0.0.1'), /Connection refused/);
}
{ // IPv6: address forms, SLAAC, EUI-64, a ping, and a saved bench
  assert.equal(show6(parse6('2001:0DB8:0000:0000:0000:0000:0000:0001')), '2001:db8::1');
  assert.equal(parse6('2001::db8::1'), null);
  assert.equal(eui64('2001:db8::', 'fc99.4775.cee0'), '2001:db8::fe99:47ff:fe75:cee0');
  const net = createNetwork({
    booted: true,
    devices: [{ id: 'R1', model: 'ISR4321', config: 'ipv6 unicast-routing\ninterface g0/0/0\n ipv6 address 2001:db8:1::/64 eui-64\n ipv6 address fe80::1 link-local\n no shutdown' }, { id: 'A', model: 'PC' }],
    cables: [{ a: 'A NIC', b: 'R1 G0/0/0' }], tasks: [{ text: 's', check: { slaac: { device: 'A' } } }],
  });
  assert.equal(net.tasks()[0].done, true);
  run(net, 'R1', ['enable', 'show ipv6 interface brief']);
  assert.match(last(net, 'R1'), /FE80::1\n\s+2001:DB8:1:0:/);
  run(net, 'A', ['ipconfig']);
  assert.match(last(net, 'A'), /IPv6 Address[ .]+: 2001:db8:1:0:[\s\S]*fe80::1/);
  run(net, 'A', ['ping fe80::1']);
  assert.match(last(net, 'A'), /Received = 4/);
  run(net, 'R1', ['show running-config']);
  assert.match(last(net, 'R1'), /ipv6 address 2001:DB8:1::\/64 eui-64/);
  const again = createNetwork(net.lab, { booted: true });
  again.restore(net.snapshot()); again.tick(40000);
  run(again, 'A', ['ping fe80::1']);
  assert.match(last(again, 'A'), /Received = 4/);
}
{ // as on the real thing: unsaved work is lost, filters work, and the small print matters
  const r = (id, ip) => ({ id, model: 'ISR4321', config: `interface g0/0/0\n ip address ${ip} 255.255.255.0\n no shutdown\nrouter ospf 1\n network 10.0.0.0 0.0.0.255 area 0` });
  const net = createNetwork({ booted: true, devices: [r('R1', '10.0.0.1'), r('R2', '10.0.0.2')], cables: [{ type: 'cross', a: 'R1 G0/0/0', b: 'R2 G0/0/0' }], tasks: [] });
  const show = l => { run(net, 'R1', [l]); return last(net, 'R1'); };
  run(net, 'R1', ['enable']);
  assert.equal(show('show running-config | include hostname'), 'hostname R1');
  assert.match(show('show running-config | section router'), /^router ospf 1\n network/);
  run(net, 'R1', ['conf t', 'hostname Changed', 'end', 'reload']);
  assert.match(net.prompt('R1'), /Save\? \[yes\/no\]/);
  run(net, 'R1', ['no', '']); net.tick(40000);
  run(net, 'R1', ['enable']);
  assert.equal(net.prompt('R1'), 'R1#', 'the unsaved name is gone, the saved config is back');
  assert.match(show('show ip interface brief'), /10\.0\.0\.1/);
  run(net, 'R1', ['conf t', 'hostname Kept', 'end', 'write memory', 'reload', '']); net.tick(40000);
  run(net, 'R1', ['enable']);
  assert.equal(net.prompt('R1'), 'Kept#');
  net.tick(8000); net.tick(8000);
  assert.match(show('show ip ospf neighbor'), /FULL/);
  run(net, 'R1', ['conf t', 'int g0/0/0', 'ip ospf hello-interval 5', 'end']); net.tick(8000); net.tick(8000);
  assert.doesNotMatch(show('show ip ospf neighbor'), /FULL/, 'mismatched timers never become neighbors');
  run(net, 'R1', ['conf t', 'int g0/0/0', 'no ip ospf hello-interval 5', 'ip ospf hello-interval 10', 'ip mtu 1400', 'end']); net.tick(8000); net.tick(8000);
  assert.match(show('show ip ospf neighbor'), /EXSTART/, 'an MTU mismatch sticks in EXSTART');
  run(net, 'R1', ['conf t', 'ip route 172.16.0.0 255.255.0.0 10.0.0.2', 'ip route 172.16.0.0 255.255.0.0 10.0.0.9 200', 'end']);
  assert.match(show('show ip route static'), /\[1\/0\] via 10\.0\.0\.2/);
  assert.doesNotMatch(last(net, 'R1'), /200\/0/, 'the floating route waits');
}
{ // DHCP snooping, ARP inspection, and a port that recovers by itself
  const net = createNetwork({
    booted: true,
    devices: [
      { id: 'R1', model: 'ISR4321', config: 'interface g0/0/0\n ip address 10.0.0.1 255.255.255.0\n no shutdown\nip dhcp pool P\n network 10.0.0.0 255.255.255.0\n default-router 10.0.0.1' },
      { id: 'S1', model: 'WS-C2960+24TC-L', config: 'interface fa0/1\n spanning-tree portfast\ninterface fa0/2\n spanning-tree portfast\ninterface g0/1\n spanning-tree portfast' },
      { id: 'A', model: 'PC', dhcp: true }, { id: 'B', model: 'PC', ip: '10.0.0.50', mask: '255.255.255.0' }],
    cables: [{ a: 'R1 G0/0/0', b: 'S1 G0/1' }, { a: 'A NIC', b: 'S1 F0/1' }, { a: 'B NIC', b: 'S1 F0/2' }], tasks: [],
  });
  const s1 = (...l) => run(net, 'S1', ['enable', 'conf t', ...l, 'end']);
  const renew = () => { run(net, 'A', ['ipconfig /release', 'ipconfig /renew']); return net.device('A').ip; };
  assert.match(renew(), /^10\.0\.0\./);
  s1('ip dhcp snooping', 'ip dhcp snooping vlan 1');
  assert.doesNotMatch(renew() || '', /^10\./, 'an untrusted uplink drops the server\'s offer');
  s1('interface g0/1', 'ip dhcp snooping trust');
  assert.match(renew(), /^10\.0\.0\./);
  const reply = () => { run(net, 'B', ['ping 10.0.0.1']); return /Reply from 10\.0\.0\.1: bytes/.test(last(net, 'B')); };
  assert.ok(reply());
  s1('ip arp inspection vlan 1', 'interface g0/1', 'ip arp inspection trust');
  assert.ok(!reply(), 'a static host on an untrusted port is dropped by ARP inspection');
  s1('interface fa0/2', 'ip arp inspection trust');
  assert.ok(reply());
  s1('errdisable recovery cause psecure-violation', 'errdisable recovery interval 30', 'interface fa0/2', 'switchport mode access', 'switchport port-security mac-address 0000.0000.0001', 'switchport port-security');
  run(net, 'B', ['ping 10.0.0.1']); net.tick(1000);
  assert.equal(net.ifStatus('S1', 'FastEthernet0/2')[1], 'down (err-disabled)');
  net.tick(31000); net.tick(1000);
  assert.equal(net.ifStatus('S1', 'FastEthernet0/2')[0], 'up');
  run(net, 'S1', ['enable', 'show running-config']);
  assert.match(last(net, 'S1'), /ip dhcp snooping vlan 1[\s\S]*errdisable recovery interval 30[\s\S]*ip dhcp snooping trust/);
}
console.log('engine: all checks passed');
