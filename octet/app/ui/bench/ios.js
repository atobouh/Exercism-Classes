// The everyday IOS behaviour around the protocols: a running and a saved
// configuration, output filters, the show and clear commands, and settings the
// network doesn't act on but IOS keeps in the configuration.

// What makes up a configuration. Everything else (tables, counters, link
// state) is runtime, and a reload loses it.
const DEVICE = ['hostname', 'routes', 'vlans', 'gw', 'secret', 'routing', 'stpPrio', 'stpMode', 'pfDefault', 'bpduDefault', 'users', 'domain', 'vty', 'encrypt', 'rsa', 'v6routing', 'routes6', 'ospfCfg', 'ospf6Cfg', 'dhcpPools', 'dhcpExcl', 'acls', 'nat', 'extra', 'noCdp', 'lldp', 'snoop', 'dai', 'recovery', 'recoveryEvery'];
const PORT = ['shutdown', 'ip', 'mask', 'mode', 'vlan', 'native', 'portfast', 'clock', 'desc', 'encap', 'nativeTag', 'routed', 'allowed', 'aclIn', 'aclOut', 'nat', 'helper', 'ospfCost', 'ospfArea', 'ospfPri', 'bw', 'chan', 'chanMode', 'psec', 'modeSet', 'bpduguard', 'guard', 'stpCost', 'hsrp', 'vrrp', 'v6', 'v6on', 'v6auto', 'ospf6', 'extra', 'ospfHello', 'ospfDead', 'ospfNet', 'mtu', 'voice', 'trust', 'noCdp'];
const LOGICAL = ['sub', 'parent', 'svi', 'loop', 'po', 'mac'];
const copy = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

export function getConfig(d) {
  const c = { dev: {}, ifs: {} };
  for (const k of DEVICE) c.dev[k] = copy(d[k]);
  if (c.dev.nat) c.dev.nat.table = c.dev.nat.table.filter(x => x.kind === 'static');
  for (const [n, f] of Object.entries(d.ifs)) {
    const p = {};
    for (const k of [...PORT, ...LOGICAL]) if (f[k] !== undefined) p[k] = copy(f[k]);
    // counters and learned addresses aren't configuration; sticky ones are
    if (p.psec) Object.assign(p.psec, { count: 0, hit: false, last: '', macs: p.psec.macs.filter(m => m.type !== 'SecureDynamic') });
    for (const kind of ['hsrp', 'vrrp']) if (p[kind]) for (const g of Object.values(p[kind])) { delete g.state; delete g.took; delete g.activeIp; delete g.standbyIp; }
    c.ifs[n] = p;
  }
  return c;
}

// Put a saved (or factory) configuration back. A switch keeps its VLANs: they
// live in vlan.dat, not in the startup configuration.
export function setConfig(d, saved, factory, makeIface) {
  const c = saved || factory, vlans = d.vlans;
  for (const k of DEVICE) d[k] = copy(c.dev[k]);
  d.routes = d.routes || [];
  if (d.kind === 'switch') d.vlans = { ...vlans, ...d.vlans };
  for (const n of Object.keys(d.ifs)) {
    const f = d.ifs[n];
    if (!c.ifs[n] && (f.sub || f.loop || f.po || (f.svi && n !== 'Vlan1'))) { delete d.ifs[n]; continue; }
    const base = c.ifs[n] || factory.ifs[n] || {};
    d.ifs[n] = Object.assign(makeIface({}), { mac: f.mac, phys: f.phys, medium: f.medium }, copy(base), { proto: false, upSince: 0 });
  }
  for (const [n, p] of Object.entries(c.ifs)) if (!d.ifs[n]) d.ifs[n] = Object.assign(makeIface({}), copy(p));
}

// `show ... | include x`, exclude, begin and section, as IOS filters its output.
export function filterOutput(text, how, pattern) {
  let re; try { re = new RegExp(pattern); } catch { return text; }
  const lines = text.split('\n'), kind = ['include', 'exclude', 'begin', 'section'].find(k => k.startsWith(how.toLowerCase()));
  if (kind === 'include') return lines.filter(l => re.test(l)).join('\n');
  if (kind === 'exclude') return lines.filter(l => !re.test(l)).join('\n');
  if (kind === 'begin') { const i = lines.findIndex(l => re.test(l)); return i < 0 ? '' : lines.slice(i).join('\n'); }
  if (kind === 'section') { const out = []; let inside = false; for (const l of lines) { if (re.test(l) && !l.startsWith(' ')) inside = true; else if (!l.startsWith(' ')) inside = false; if (inside || re.test(l)) out.push(l); } return out.join('\n'); }
  return null;
}

// Settings IOS records that change nothing on the wire here.
const KEPT = {
  conf: ['logging host <ip>', 'logging <ip>', 'logging trap <word>', 'logging buffered <num>', 'ntp server <ip>', 'ntp master', 'ntp master <num>', 'snmp-server community <word> <word>', 'snmp-server location <rest>', 'snmp-server contact <rest>', 'snmp-server host <ip> <rest>', 'ip name-server <ip>', 'ip host <word> <ip>', 'aaa new-model', 'aaa authentication login <rest>', 'radius server <word>', 'tacacs server <word>', 'security passwords min-length <num>', 'login block-for <num> attempts <num> within <num>', 'clock timezone <word> <num>', 'no ip http server', 'ip http server', 'ip http secure-server', 'vtp mode <word>', 'vtp domain <word>', 'mls qos', 'key chain <word>', 'archive', 'ip cef'],
  if: ['mtu <num>', 'ip mtu <num>', 'no ip proxy-arp', 'ip proxy-arp', 'negotiation auto', 'mdix auto', 'mls qos trust <word>', 'power inline <word>', 'switchport nonegotiate', 'switchport port-security aging time <num>', 'switchport port-security aging type <word>', 'storm-control <word> level <word>', 'storm-control action <word>', 'ipv6 nd raguard', 'ip dhcp snooping limit rate <num>', 'ip ospf authentication <word>', 'cdp timer <num>'],
};

export function createIOS(x) {
  const { devs, D, cmd, err, iface, natural, short, portList, clockNow, peerOf, isOn, ipn, netOf, maskLen, isIp } = x;
  const EXEC = 'user priv';
  const bad = () => err("% Invalid input detected at '^' marker.");

  /* ---------- kept settings, shown in the configuration ---------- */
  const keep = (holder, line) => {
    const key = line.replace(/\s+\S+$/, '');
    holder.extra = [...(holder.extra || []).filter(l => l !== line && !(/^(mtu|ip mtu|logging trap|clock timezone|vtp mode|vtp domain|security passwords min-length|login block-for)\b/.test(line) && l.replace(/\s+\S+$/, '') === key)), line];
  };
  for (const mode of ['conf', 'if']) for (const pat of KEPT[mode]) {
    const words = pat.split(' ');
    const handler = (d, s, args) => {
      let i = 0;
      const line = words.map(w => (w.startsWith('<') ? args[i++] : w)).join(' ');
      if (mode === 'conf') keep(d, line);
      else { const f = d.ifs[s.ifc]; keep(f, line); if (line.startsWith('mtu ') || line.startsWith('ip mtu ')) f.mtu = +line.split(' ').pop(); }
    };
    cmd(mode, pat, handler);
    if (!pat.startsWith('no ')) cmd(mode, 'no ' + pat, (d, s) => { const holder = mode === 'conf' ? d : d.ifs[s.ifc], head = words.filter(w => !w.startsWith('<')).join(' '); holder.extra = (holder.extra || []).filter(l => !l.startsWith(head)); if (/mtu/.test(head)) holder.mtu = 0; });
  }

  /* ---------- show ---------- */
  const names = d => Object.keys(d.ifs).sort(natural);
  const mmss = ms => { const t = Math.max(0, Math.floor(ms / 1000)); return `${String(Math.floor(t / 3600)).padStart(2, '0')}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };
  cmd(EXEC, 'show clock', d => {
    const [day, date, month, year, time] = new Date().toUTCString().replace(',', '').split(' ');
    const synced = (d.extra || []).some(l => /^ntp (server|master)/.test(l)); // a * marks a clock nothing has set
    return `${synced ? '' : '*'}${time}.000 UTC ${day} ${month} ${+date} ${year}`;
  });
  cmd(EXEC, 'show users', d => `    Line       User       Host(s)              Idle       Location\n*  0 con 0                idle                 00:00:00`);
  cmd(EXEC, 'show flash', d => `System flash directory:\nFile  Length      Name/status\n  1   ${d.kind === 'router' ? '486' : '21'}000000   ${d.m.platform.toLowerCase().replace(/[^a-z0-9]+/g, '')}-universalk9.bin\n  2   1038        vlan.dat`);
  cmd(EXEC, 'show history', (d, s) => s.hist.slice(-20).map(l => '  ' + l).join('\n'));
  cmd(EXEC, 'show logging', d => `Syslog logging: enabled\n    Trap logging: level ${((d.extra || []).find(l => l.startsWith('logging trap ')) || 'logging trap informational').split(' ').pop()}\n${(d.extra || []).filter(l => /^logging (host )?\d/.test(l)).map(l => `        Logging to ${l.split(' ').pop()}`).join('\n')}\nLog Buffer (8192 bytes):\n${(d.logbuf || []).join('\n')}`);
  cmd(EXEC, 'show ntp status', d => {
    const server = ((d.extra || []).find(l => l.startsWith('ntp server ')) || '').split(' ')[2];
    const synced = (d.extra || []).some(l => l.startsWith('ntp master')) || (server && x.reaches(d, server));
    return synced ? `Clock is synchronized, stratum ${server ? 9 : 8}, reference is ${server || '.LOCL.'}` : 'Clock is unsynchronized, stratum 16, no reference clock';
  });
  cmd(EXEC, 'show ip interface', d => names(d).map(n => x.showIpInterface(d, n)).join('\n'));
  cmd(EXEC, 'show interfaces', d => names(d).map(n => x.showInterface(d, n)).join('\n'));
  cmd(EXEC, 'show interfaces description', d => 'Interface                      Status         Protocol Description\n' + names(d).map(n => { const f = d.ifs[n], [st, pr] = x.ifStatus(d, n); return `${short(n).padEnd(31)}${st.replace('administratively', 'admin').padEnd(15)}${pr.padEnd(9)}${f.desc || ''}`; }).join('\n'));
  const switchport = (d, n) => { const f = d.ifs[n]; return `Name: ${short(n)}\nSwitchport: ${f.routed ? 'Disabled' : 'Enabled'}\nAdministrative Mode: ${f.mode === 'trunk' ? 'trunk' : f.modeSet ? 'static access' : 'dynamic auto'}\nOperational Mode: ${!f.proto ? 'down' : f.mode === 'trunk' ? 'trunk' : 'static access'}\nAccess Mode VLAN: ${f.vlan} (${d.vlans[f.vlan] || 'Inactive'})\nTrunking Native Mode VLAN: ${f.native}\nVoice VLAN: ${f.voice || 'none'}\nTrunking VLANs Enabled: ${f.allowed ? f.allowed.join(',') : 'ALL'}\n`; };
  cmd(EXEC, 'show interfaces switchport', d => names(d).filter(n => !d.ifs[n].svi).map(n => switchport(d, n)).join('\n'), 'switch');
  cmd(EXEC, 'show interfaces <if> switchport', (d, s, a) => (d.ifs[a[0]] ? switchport(d, a[0]) : bad()), 'switch');
  cmd('priv', 'terminal length <num>', () => {});

  /* ---------- neighbors ---------- */
  function neighbors(d, proto) {
    if (proto === 'cdp' ? d.noCdp : !d.lldp) return [];
    const out = [];
    for (const n of names(d)) {
      const f = d.ifs[n]; if (!f.proto || f.svi || f.sub || f.po || (proto === 'cdp' && f.noCdp)) continue;
      const pe = peerOf(d.id, n); if (!pe) continue;
      const o = D(pe.dev), g = o.ifs[pe.port.iface];
      if (o.kind === 'pc' || o.kind === 'hub' || !isOn(o) || (proto === 'cdp' ? o.noCdp || (g && g.noCdp) : !o.lldp)) continue;
      out.push({ n, o, theirs: pe.port.iface });
    }
    return out;
  }
  cmd(EXEC, 'show cdp neighbors detail', d => neighbors(d, 'cdp').map(({ n, o, theirs }) => `-------------------------\nDevice ID: ${o.hostname}\nEntry address(es):\n${names(o).filter(k => o.ifs[k].ip).slice(0, 1).map(k => `  IP address: ${o.ifs[k].ip}`).join('\n')}\nPlatform: cisco ${o.m.platform},  Capabilities: ${o.kind === 'router' ? 'Router' : 'Switch'}\nInterface: ${n},  Port ID (outgoing port): ${theirs}\nHoldtime : 163 sec\n\nVersion :\n${o.m.software}`).join('\n') || (d.noCdp ? '% CDP is not enabled' : ''));
  cmd(EXEC, 'show lldp neighbors', d => (!d.lldp ? '% LLDP is not enabled' : 'Capability codes:\n    (R) Router, (B) Bridge\n\nDevice ID           Local Intf     Hold-time  Capability      Port ID\n' + neighbors(d, 'lldp').map(({ n, o, theirs }) => `${o.hostname.padEnd(20)}${short(n).padEnd(15)}120        ${(o.kind === 'router' ? 'R' : 'B').padEnd(16)}${short(theirs)}`).join('\n')));
  cmd('conf', 'cdp run', d => { d.noCdp = false; });
  cmd('conf', 'no cdp run', d => { d.noCdp = true; });
  cmd('conf', 'lldp run', d => { d.lldp = true; });
  cmd('conf', 'no lldp run', d => { d.lldp = false; });
  cmd('if', 'cdp enable', (d, s) => { d.ifs[s.ifc].noCdp = false; });
  cmd('if', 'no cdp enable', (d, s) => { d.ifs[s.ifc].noCdp = true; });
  cmd('if', 'lldp transmit', () => {}); cmd('if', 'lldp receive', () => {});

  /* ---------- routing detail ---------- */
  const only = (d, letter) => x.showRoute(d).split('\n').filter((l, i) => i < 4 || l.startsWith(letter) || l.startsWith('Gateway') || !l).join('\n');
  cmd(EXEC, 'show ip route static', d => only(d, 'S'), 'routing');
  cmd(EXEC, 'show ip route ospf', d => only(d, 'O'), 'routing');
  cmd(EXEC, 'show ip route connected', d => only(d, 'C'), 'routing');
  cmd(EXEC, 'show ip route <ip>', (d, s, a) => { const r = x.route(d, a[0]); return r ? `Routing entry for ${r.net ? `${r.net}/${maskLen(r.mask)}` : a[0]}\n  Known via "${r.proto || 'connected'}"\n  * ${r.nh === a[0] ? 'directly connected' : r.nh}, via ${r.n}` : '% Network not in table'; }, 'routing');
  cmd(EXEC, 'show ip ospf interface', d => x.ospfIfs(d).map(i => { const nbrs = ((d.ospf && d.ospf.nbrs) || []).filter(b => b.n === i.n), f = d.ifs[i.n]; return `${i.n} is up, line protocol is up\n  Internet Address ${i.ip}/${maskLen(i.mask)}, Area ${i.area}\n  Process ID ${d.ospfCfg.pid}, Network Type ${f.loop ? 'LOOPBACK' : f.ospfNet === 'point-to-point' || i.n.startsWith('Serial') ? 'POINT_TO_POINT' : 'BROADCAST'}, Cost: ${i.cost}\n  Priority ${i.pri}\n  Timer intervals configured, Hello ${f.ospfHello || 10}, Dead ${f.ospfDead || (f.ospfHello || 10) * 4}\n  ${i.passive ? 'No Hellos (Passive interface)' : `Neighbor Count is ${nbrs.length}, Adjacent neighbor count is ${nbrs.filter(b => b.state === 'FULL').length}`}`; }).join('\n'), 'routing');
  cmd(EXEC, 'show ip ospf database', d => { if (!d.ospfCfg) return ''; const mine = x.ospfRid(d); const ids = [mine, ...new Set(((d.ospf && d.ospf.nbrs) || []).map(b => b.rid))]; return `\n            OSPF Router with ID (${mine}) (Process ID ${d.ospfCfg.pid})\n\n                Router Link States (Area 0)\n\nLink ID         ADV Router      Age         Seq#       Checksum Link count\n` + ids.map((r, i) => `${r.padEnd(16)}${r.padEnd(16)}${String(12 + i * 7).padEnd(12)}0x8000000${i + 2} 0x00A1F${i}   2`).join('\n'); }, 'routing');
  cmd('if', 'ip ospf hello-interval <num>', (d, s, a) => { d.ifs[s.ifc].ospfHello = +a[0]; }, 'routing');
  cmd('if', 'ip ospf dead-interval <num>', (d, s, a) => { d.ifs[s.ifc].ospfDead = +a[0]; }, 'routing');
  cmd('if', 'ip ospf network point-to-point', (d, s) => { d.ifs[s.ifc].ospfNet = 'point-to-point'; }, 'routing');
  cmd('if', 'no ip ospf network', (d, s) => { d.ifs[s.ifc].ospfNet = ''; }, 'routing');
  cmd('priv', 'clear ip route *', d => { d.arp = {}; }, 'routing');
  cmd('priv', 'clear arp-cache', d => { d.arp = {}; });
  cmd('priv', 'clear mac address-table dynamic', d => { d.macs = {}; }, 'switch');
  cmd(EXEC, 'show mac address-table dynamic', d => x.showMac(d), 'switch');
  cmd(EXEC, 'show vlan', d => x.showVlan(d), 'switch');
  cmd(EXEC, 'show spanning-tree summary', d => `Switch is in ${d.stpMode || 'pvst'} mode\nRoot bridge for: ${Object.entries(d.stpInfo || {}).filter(([, i]) => i.root === d).map(([v]) => 'VLAN' + v.padStart(4, '0')).join(', ') || 'none'}\nPortfast Default             is ${d.pfDefault ? 'enabled' : 'disabled'}\nPortFast BPDU Guard Default  is ${d.bpduDefault ? 'enabled' : 'disabled'}`, 'switch');
  cmd(EXEC, 'traceroute <ip>', (d, s, a) => `Type escape sequence to abort.\nTracing the route to ${a[0]}\n` + x.trace(d, a[0]).map((h, i) => `  ${i + 1} ${h || '*  *  *'}${h ? ' 1 msec 0 msec 1 msec' : ''}`).join('\n'));

  /* ---------- DHCP snooping, ARP inspection, error recovery ---------- */
  const vlanList = t => { const out = []; for (const p of t.split(',')) { const m = /^(\d+)(?:-(\d+))?$/.exec(p); if (!m) return []; for (let v = +m[1]; v <= +(m[2] || m[1]); v++) out.push(v); } return out; };
  cmd('conf', 'ip dhcp snooping', d => { d.snoop = d.snoop || { on: false, vlans: [] }; d.snoop.on = true; }, 'switch');
  cmd('conf', 'no ip dhcp snooping', d => { if (d.snoop) d.snoop.on = false; }, 'switch');
  cmd('conf', 'ip dhcp snooping vlan <word>', (d, s, a) => { d.snoop = d.snoop || { on: false, vlans: [] }; d.snoop.vlans = [...new Set([...d.snoop.vlans, ...vlanList(a[0])])]; }, 'switch');
  cmd('conf', 'no ip dhcp snooping information option', () => {}, 'switch');
  cmd('conf', 'ip arp inspection vlan <word>', (d, s, a) => { d.dai = [...new Set([...(d.dai || []), ...vlanList(a[0])])]; }, 'switch');
  cmd('conf', 'no ip arp inspection vlan <word>', (d, s, a) => { d.dai = (d.dai || []).filter(v => !vlanList(a[0]).includes(v)); }, 'switch');
  cmd('if', 'ip dhcp snooping trust', (d, s) => { const f = d.ifs[s.ifc]; f.trust = { ...(f.trust || {}), dhcp: true }; }, 'switch');
  cmd('if', 'ip arp inspection trust', (d, s) => { const f = d.ifs[s.ifc]; f.trust = { ...(f.trust || {}), arp: true }; }, 'switch');
  cmd(EXEC, 'show ip dhcp snooping', d => `Switch DHCP snooping is ${d.snoop && d.snoop.on ? 'enabled' : 'disabled'}\nDHCP snooping is configured on following VLANs:\n${(d.snoop && d.snoop.vlans.join(',')) || 'none'}\nInterface                  Trusted\n-----------------------    -------\n` + names(d).filter(n => (d.ifs[n].trust || {}).dhcp).map(n => `${n.padEnd(27)}yes`).join('\n'), 'switch');
  cmd(EXEC, 'show ip arp inspection', d => ` Vlan     Configuration    Operation\n ----     -------------    ---------\n` + (d.dai || []).map(v => ` ${String(v).padEnd(9)}Enabled          Active`).join('\n'), 'switch');
  cmd('conf', 'errdisable recovery cause <word>', (d, s, a) => { d.recovery = [...new Set([...(d.recovery || []), a[0].toLowerCase()])]; }, 'switch');
  cmd('conf', 'errdisable recovery interval <num>', (d, s, a) => { if (+a[0] < 30) return bad(); d.recoveryEvery = +a[0]; }, 'switch');
  cmd(EXEC, 'show errdisable recovery', d => `ErrDisable Reason            Timer Status\n-----------------            --------------\n${['bpduguard', 'psecure-violation'].map(c => `${c.padEnd(29)}${(d.recovery || []).some(r => r === c || r === 'all') ? 'Enabled' : 'Disabled'}`).join('\n')}\n\nTimer interval: ${d.recoveryEvery || 300} seconds`, 'switch');
  cmd('if', 'switchport voice vlan <num>', (d, s, a) => { const v = +a[0]; if (!d.vlans[v]) d.vlans[v] = 'VLAN' + String(v).padStart(4, '0'); d.ifs[s.ifc].voice = v; }, 'switch');

  // lines these settings add to the running configuration
  const portLines = f => `${f.voice ? ` switchport voice vlan ${f.voice}\n` : ''}${(f.trust || {}).dhcp ? ' ip dhcp snooping trust\n' : ''}${(f.trust || {}).arp ? ' ip arp inspection trust\n' : ''}${f.ospfHello ? ` ip ospf hello-interval ${f.ospfHello}\n` : ''}${f.ospfDead ? ` ip ospf dead-interval ${f.ospfDead}\n` : ''}${f.ospfNet ? ` ip ospf network ${f.ospfNet}\n` : ''}${f.noCdp ? ' no cdp enable\n' : ''}${(f.extra || []).map(l => ` ${l}\n`).join('')}`;
  const globalLines = d => {
    const out = [...(d.noCdp ? ['no cdp run'] : []), ...(d.lldp ? ['lldp run'] : []), ...(d.snoop && d.snoop.vlans.length ? [`ip dhcp snooping vlan ${d.snoop.vlans.join(',')}`] : []), ...(d.snoop && d.snoop.on ? ['ip dhcp snooping'] : []), ...(d.dai && d.dai.length ? [`ip arp inspection vlan ${d.dai.join(',')}`] : []), ...(d.recovery || []).map(c => `errdisable recovery cause ${c}`), ...(d.recoveryEvery ? [`errdisable recovery interval ${d.recoveryEvery}`] : []), ...(d.extra || [])];
    return out.length ? out.join('\n') + '\n!\n' : '';
  };
  return { portLines, globalLines };
}
