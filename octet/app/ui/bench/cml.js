// An Octet lab as a Cisco Modeling Labs topology, so the same lab can be run on
// real IOS: the devices, the cabling and each device's starting configuration.
// The layout follows Cisco's own lab files (github.com/CiscoDevNet/cml-community).

// What stands in for each kind of device, on the images CML Free includes.
const NODE = { router: 'iol-xe', switch: 'ioll2-xe', hub: 'unmanaged_switch', pc: 'desktop' };
// CML Free runs this many routers and switches at once.
export const FREE_LIMIT = 5;

const quote = s => JSON.stringify(String(s)); // a JSON string is a valid YAML string
const block = (text, pad) => text.split('\n').map(l => (l ? pad + l : '')).join('\n');

export function toCML(net) {
  const notes = [], nodes = [], links = [], ids = new Map();
  const cables = net.cables.filter(c => c.a && c.b && !/console|usb/.test(c.type));
  const usable = net.devices.filter(d => {
    // a PC with no network cable and no address is only there to hold a console cable: CML has its own
    if (d.kind === 'pc' && !d.ip && !d.dhcp && !cables.some(c => c.a.dev === d.id || c.b.dev === d.id)) return false;
    if (NODE[d.kind]) return true;
    notes.push(`${d.id} (${d.m.name}) has no CML equivalent and was left out.`);
    return false;
  });

  // Octet's port names become CML's: the n-th wired or configured port of a
  // router or switch is Ethernet0/n, four to a slot.
  const names = new Map();
  const portName = (d, i) => (d.kind === 'router' || d.kind === 'switch' ? `Ethernet${Math.floor(i / 4)}/${i % 4}` : d.kind === 'pc' ? `eth${i}` : `port${i}`);
  for (const d of usable) {
    const config = d.kind === 'router' || d.kind === 'switch' ? net.startingConfig(d.id) : '';
    const wired = new Set(cables.flatMap(c => [c.a, c.b]).filter(e => e.dev === d.id).map(e => net.portOf(e).iface));
    const set = new Set(config.match(/^interface (?:GigabitEthernet|FastEthernet|TenGigabitEthernet|Serial)[\d/]+(?=[\s.]|$)/gm)?.filter(line => {
      const body = config.split(line + '\n')[1]?.split('!')[0] || '';
      return body.trim() && !/^\s*(no ip address\s*)?(shutdown\s*)?$/.test(body); // only ports someone set up
    }).map(l => l.slice(10)) || []);
    const order = [...new Set(d.m.ports.map(p => p.iface))].filter(n => wired.has(n) || set.has(n));
    const map = new Map(order.map((n, i) => [n, { i, name: portName(d, i) }]));
    names.set(d.id, { map, config });
  }

  for (const [n, d] of usable.entries()) {
    const { map, config } = names.get(d.id);
    ids.set(d.id, `n${n}`);
    const count = Math.max(d.kind === 'pc' ? 1 : 4, map.size);
    const ifaces = Array.from({ length: count }, (_, i) => `      - { id: i${i}, label: ${quote(portName(d, i))}, slot: ${i}, type: physical }`);
    let text = '', file = '';
    if (d.kind === 'router' || d.kind === 'switch') {
      file = 'ios_config.txt';
      text = translate(config, map, d, notes);
    } else if (d.kind === 'pc') {
      file = 'node.cfg';
      text = `hostname ${d.id}\n` + (d.dhcp ? 'ip link set eth0 up\nudhcpc -i eth0\n' : d.ip ? `ip link set eth0 up\nip addr add ${d.ip}/${bits(d.mask)} dev eth0\n${d.pcgw ? `ip route add default via ${d.pcgw}\n` : ''}` : '# set the address yourself, as the task asks\n');
    }
    nodes.push([
      `  - id: n${n}`, `    label: ${quote(d.id)}`, `    node_definition: ${NODE[d.kind]}`, `    x: ${Math.round(d.x)}`, `    y: ${Math.round(d.y)}`,
      `    interfaces:`, ...ifaces,
      ...(file ? ['    configuration:', `      - name: ${file}`, '        content: |-', block(text.replace(/\n+$/, ''), '          ')] : []),
    ].join('\n'));
  }

  for (const c of cables) {
    const ends = [c.a, c.b].map(e => ({ id: ids.get(e.dev), port: (names.get(e.dev) || { map: new Map() }).map.get(net.portOf(e).iface) }));
    if (c.type === 'serial') { notes.push(`The serial link ${c.a.dev} to ${c.b.dev} was left out: these images have no serial ports.`); continue; }
    if (ends.every(e => e.id && e.port)) links.push(`  - { id: l${links.length}, n1: ${ends[0].id}, i1: i${ends[0].port.i}, n2: ${ends[1].id}, i2: i${ends[1].port.i} }`);
  }

  const heavy = usable.filter(d => d.kind === 'router' || d.kind === 'switch').length;
  if (heavy > FREE_LIMIT) notes.push(`This lab has ${heavy} routers and switches; CML Free runs ${FREE_LIMIT} at once.`);
  const renamed = usable.flatMap(d => [...names.get(d.id).map].map(([was, now]) => `${d.id} ${was} is ${now.name}`));
  const tasks = (net.lab.tasks || net.lab.task || []).map((t, i) => `${i + 1}. ${t.text}`);
  const about = ['Exported from Octet.', '', 'Tasks:', ...tasks, '', 'Port names here:', ...renamed, ...(notes.length ? ['', 'Notes:', ...notes] : [])].join('\n');
  const yaml = [
    'lab:', `  title: ${quote(net.lab.title || 'Octet lab')}`, '  version: 0.3.0', `  description: ${quote(net.lab.summary || '')}`, '  notes: |-', block(about, '    '),
    'nodes:', ...nodes, links.length ? 'links:' : 'links: []', ...links, '',
  ].join('\n');
  return { yaml, notes, heavy };
}

const bits = mask => (mask || '255.255.255.0').split('.').reduce((n, o) => n + (+o).toString(2).split('1').length - 1, 0);

// The bench's running configuration, as real IOS will take it.
function translate(config, map, d, notes) {
  let text = config
    .replace(/^Building configuration\.\.\.\n\nCurrent configuration.*\n/, '')
    .replace(/^version .*\n/m, '')
    // the bench prints placeholder hashes; IOS needs the real words
    .replace(/^enable secret 9 \$9\$.*$/m, d.secret ? `enable secret ${d.secret}` : '!')
    .replace(/^username (\S+)( privilege \d+)? secret 9 \$9\$.*$/gm, (line, user, level) => `username ${user}${level || ''} secret ${((d.users || {})[user] || {}).secret || 'cisco'}`)
    // these switches need the trunk encapsulation before the mode
    .replace(/^( *)switchport mode trunk$/gm, '$1switchport trunk encapsulation dot1q\n$1switchport mode trunk')
    // longest names first, so 0/1 doesn't match inside 0/10
    ;
  for (const [was, now] of [...map].sort((a, b) => b[0].length - a[0].length)) text = text.replace(new RegExp(was.replace(/\//g, '\\/') + '(?![\\d/])', 'g'), now.name);
  // drop the blocks of ports that don't exist on the stand-in
  text = text.split('\n!\n').filter(part => !/^interface (GigabitEthernet|FastEthernet|TenGigabitEthernet|Serial)/.test(part.trim())).join('\n!\n');
  if (d.rsa) notes.push(`On ${d.id}, run "crypto key generate rsa modulus ${d.rsa}" once it has booted: keys aren't part of a configuration.`);
  // real router ports start shut down, and the bench only prints the ones that are
  return text.replace(/^(interface (?!Vlan)\S+\n)((?: .*\n)*)/gm, (block_, head, body) => (/^ shutdown$/m.test(body) ? block_ : `${head}${body} no shutdown\n`));
}
