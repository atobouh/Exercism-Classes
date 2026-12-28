// IPv6 for the bench: addresses, neighbor discovery and SLAAC, static routes,
// OSPFv3, ping, and the commands for them. It rides on the engine's layer 2,
// so VLANs, trunks and spanning tree apply to it as they do to IPv4.

/* ---------- addresses ---------- */
export function parse6(text) {
  const t = String(text || '').toLowerCase();
  if (!/^[0-9a-f:]+$/.test(t) || !t.includes(':') || t.split('::').length > 2) return null;
  const part = s => (s ? s.split(':') : []);
  const [head, tail] = t.split('::'), a = part(head), b = part(tail);
  if (tail === undefined ? a.length !== 8 : a.length + b.length > 7) return null;
  const all = tail === undefined ? a : [...a, ...Array(8 - a.length - b.length).fill('0'), ...b];
  if (all.some(x => x.length < 1 || x.length > 4)) return null;
  return all.reduce((n, x) => (n << 16n) | BigInt('0x' + x), 0n);
}
// The short form of RFC 5952: the longest run of zero groups becomes ::
export function show6(n) {
  const g = Array.from({ length: 8 }, (_, i) => Number((n >> BigInt(16 * (7 - i))) & 0xffffn));
  let at = -1, len = 1;
  for (let i = 0; i < 8; i++) { if (g[i]) continue; let j = i; while (j < 8 && !g[j]) j++; if (j - i > len) { at = i; len = j - i; } i = j; }
  const hex = x => x.map(v => v.toString(16)).join(':');
  return at < 0 ? hex(g) : `${hex(g.slice(0, at))}::${hex(g.slice(at + len))}`;
}
export const isIp6 = t => parse6(t) !== null;
const mask6 = len => (len ? ((1n << BigInt(len)) - 1n) << BigInt(128 - len) : 0n);
const net6 = (ip, len) => show6(parse6(ip) & mask6(len));
const same6 = (a, b, len) => (parse6(a) & mask6(len)) === (parse6(b) & mask6(len));
const isLL = ip => (parse6(ip) >> 118n) === 0x3fan; // fe80::/10
export function split6(text) {
  const [ip, len] = String(text || '').split('/');
  return isIp6(ip) && /^\d+$/.test(len || '') && +len <= 128 ? { ip: show6(parse6(ip)), len: +len } : null;
}
// The interface ID from a MAC: flip the universal bit and put fffe in the middle.
export function eui64(prefix, mac) {
  const h = mac.replace(/\./g, ''), first = (parseInt(h.slice(0, 2), 16) ^ 2).toString(16).padStart(2, '0');
  return show6((parse6(prefix) & mask6(64)) | BigInt('0x' + first + h.slice(2, 6) + 'fffe' + h.slice(6)));
}

export function createIPv6(x) {
  const { devs, D, walk, isOn, cmd, err, iface, log, say, macOf, pcIf, nicOf, natural, short } = x;
  const routes = d => d.kind === 'router' || (d.kind === 'switch' && d.routing);
  const forwards = d => routes(d) && !!d.v6routing;
  const up = f => !!f && f.proto && !f.shutdown;
  const enabled = f => !!(f.v6 && f.v6.length) || f.v6on || f.v6auto;

  const linkLocal = (d, n) => (d.ifs[n].v6 || []).find(a => a.ll)?.ip || eui64('fe80::', macOf(d, n));
  // What a router on this link advertises: its global /64 prefixes, and itself as the gateway.
  function advertised(d, n) {
    const out = [];
    for (const e of walk(d.id, n).ends) {
      const r = D(e.dev); if (r === d || !isOn(r) || !forwards(r) || !up(r.ifs[e.n])) continue;
      for (const a of r.ifs[e.n].v6 || []) if (!a.ll && a.len === 64) out.push({ prefix: net6(a.ip, 64), gw: linkLocal(r, e.n) });
    }
    return out;
  }
  // Every IPv6 address on a device, as { n, ip, len, ll, slaac, gw }.
  function addrs(d) {
    if (!isOn(d)) return [];
    if (d.kind === 'pc') {
      const n = nicOf(d), f = pcIf(d); if (!f || !f.proto) return [];
      const ll = { n, ip: linkLocal(d, n), len: 64, ll: true };
      if (d.v6static) return [ll, { n, ...d.v6static, gw: d.gw6 }];
      return [ll, ...advertised(d, n).map(a => ({ n, ip: eui64(a.prefix, f.mac), len: 64, slaac: true, gw: a.gw }))];
    }
    const out = [];
    for (const [n, f] of Object.entries(d.ifs)) {
      if (!enabled(f) || !up(f)) continue;
      out.push({ n, ip: linkLocal(d, n), len: 64, ll: true });
      for (const a of f.v6 || []) if (!a.ll) out.push({ n, ip: a.ip, len: a.len });
      if (f.v6auto) for (const a of advertised(d, n)) out.push({ n, ip: eui64(a.prefix, macOf(d, n)), len: 64, slaac: true, gw: a.gw });
    }
    return out;
  }
  const mine = (d, ip) => addrs(d).some(a => a.ip === ip);
  function neighbor(d, n, ip) {
    for (const e of walk(d.id, n).ends) { const o = D(e.dev); if (o !== d && addrs(o).some(a => a.n === e.n && a.ip === ip)) return { d: o, n: e.n }; }
    return null;
  }
  function route(d, dst) {
    const have = addrs(d);
    if (d.kind === 'pc') {
      const on = have.find(a => !a.ll && same6(a.ip, dst, a.len));
      if (on) return { n: on.n, nh: dst, src: on.ip };
      const g = have.find(a => !a.ll && a.gw);
      return g ? { n: g.n, nh: g.gw, src: g.ip } : null;
    }
    const src = n => (have.find(a => a.n === n && !a.ll) || have.find(a => !a.ll) || have.find(a => a.n === n) || {}).ip;
    const direct = have.find(a => !a.ll && same6(a.ip, dst, a.len));
    if (direct) return { n: direct.n, nh: dst, src: direct.ip, proto: 'C' };
    const all = [...(d.routes6 || []).map(r => ({ ...r, ad: 1, proto: 'S' })), ...((d.ospf6 && d.ospf6.routes) || []).map(r => ({ ...r, ad: 110, proto: 'O' }))];
    for (const r of all.filter(r => same6(dst, r.net, r.len)).sort((a, b) => b.len - a.len || a.ad - b.ad)) {
      const n = r.ifn || (have.find(a => !a.ll && r.nh && same6(a.ip, r.nh, a.len)) || {}).n;
      if (n && up(d.ifs[n])) return { n, nh: r.nh || dst, src: src(n), proto: r.proto, net: r.net, len: r.len };
    }
    return null;
  }
  function deliver(d, dst, from, marks, ttl = 8, hopped = false) {
    if (mine(d, dst)) return { ok: true, marks, last: d, from };
    if (hopped && (!forwards(d) || ttl <= 0)) return { ok: false, why: 'drop', marks };
    const r = route(d, dst);
    if (!r || !r.src) return { ok: false, why: 'noroute', marks, at: d.id };
    const hit = neighbor(d, r.n, r.nh);
    marks.push(...x.segment(d.id, r.n).path);
    if (!hit) return { ok: false, why: 'nd', marks, at: d.id };
    d.nd = d.nd || {}; d.nd[r.nh] = { mac: macOf(hit.d, hit.n), n: r.n };
    return deliver(hit.d, dst, from || r.src, marks, hopped ? ttl - 1 : ttl, true);
  }
  function probe(d, dst) {
    const want = show6(parse6(dst));
    const there = deliver(d, want, null, []);
    if (!there.ok) return { ok: false, why: there.why, at: there.at, marks: there.marks };
    if (there.last === d) return { ok: true, marks: there.marks };
    const back = deliver(there.last, there.from, null, []);
    return { ok: back.ok, why: back.why, at: back.at, marks: [...there.marks, ...back.marks], reply: true };
  }

  /* ---------- OSPFv3 ---------- */
  const rid = d => (d.ospf6Cfg && d.ospf6Cfg.rid) || Object.values(d.ifs).map(f => f.ip).filter(Boolean).sort().pop() || '';
  const cost = n => (n.startsWith('Serial') ? 64 : 1);
  function ospfRun(instant, clock) {
    const rs = devs.filter(d => d.ospf6Cfg && isOn(d) && forwards(d) && rid(d));
    for (const d of devs) if (!rs.includes(d)) d.ospf6 = null;
    const ifs = d => Object.entries(d.ifs).filter(([, f]) => f.ospf6 && up(f));
    for (const d of rs) {
      const seen = (d.ospf6 && d.ospf6.seen) || {}, nbrs = [];
      for (const [n, f] of ifs(d)) {
        if ((d.ospf6Cfg.passive || []).includes(n)) continue;
        for (const e of walk(d.id, n).ends) {
          const o = D(e.dev), g = o.ifs[e.n];
          if (o === d || !rs.includes(o) || !g.ospf6 || !up(g) || g.ospf6.area !== f.ospf6.area || (o.ospf6Cfg.passive || []).includes(e.n)) continue;
          const key = o.id + '|' + n; if (seen[key] == null) seen[key] = instant ? -1e9 : clock;
          nbrs.push({ dev: o.id, rid: rid(o), n, theirN: e.n, state: clock - seen[key] >= 4000 ? 'FULL' : 'INIT' });
        }
      }
      for (const k of Object.keys(seen)) if (!nbrs.some(b => b.dev + '|' + b.n === k)) delete seen[k];
      const before = (d.ospf6 && d.ospf6.nbrs) || [];
      for (const b of nbrs) if (b.state === 'FULL' && !instant && !before.some(o => o.dev === b.dev && o.n === b.n && o.state === 'FULL')) log(d, `%OSPFv3-5-ADJCHG: Process ${d.ospf6Cfg.pid}, Nbr ${b.rid} on ${b.n} from LOADING to FULL, Loading Done`);
      d.ospf6 = { nbrs, seen, routes: [] };
    }
    for (const d of rs) { // cheapest path to every router, then its prefixes
      const dist = new Map([[d.id, 0]]), first = new Map(), done = new Set();
      for (;;) {
        let u = null; for (const [k, v] of dist) if (!done.has(k) && (u === null || v < dist.get(u))) u = k;
        if (u === null) break; done.add(u);
        for (const b of D(u).ospf6.nbrs) {
          if (b.state !== 'FULL') continue;
          const c = dist.get(u) + cost(b.n);
          if (!dist.has(b.dev) || c < dist.get(b.dev)) { dist.set(b.dev, c); first.set(b.dev, u === d.id ? { n: b.n, nh: linkLocal(D(b.dev), b.theirN) } : first.get(u)); }
        }
      }
      const own = new Set(Object.values(d.ifs).flatMap(f => (f.v6 || []).filter(a => !a.ll).map(a => net6(a.ip, a.len) + '/' + a.len)));
      const best = new Map();
      for (const [id, via] of first) for (const [n, f] of ifs(D(id))) for (const a of f.v6 || []) {
        if (a.ll) continue;
        const net = net6(a.ip, a.len), key = net + '/' + a.len, metric = dist.get(id) + cost(n);
        if (!own.has(key) && (!best.has(key) || metric < best.get(key).metric)) best.set(key, { net, len: a.len, nh: via.nh, ifn: via.n, metric });
      }
      d.ospf6.routes = [...best.values()];
    }
  }

  /* ---------- commands ---------- */
  const bad = () => err("% Invalid input detected at '^' marker.");
  const ifc = (d, s) => d.ifs[s.ifc];
  const canL3 = (d, f) => d.kind !== 'switch' || f.svi || f.routed || f.loop;
  const setAddr = (d, s, a) => { const f = ifc(d, s); if (!canL3(d, f)) return bad(); f.v6 = [...(f.v6 || []).filter(o => (a.ll ? !o.ll : o.ll || o.ip !== a.ip)), a]; };
  cmd('conf', 'ipv6 unicast-routing', d => { d.v6routing = true; }, 'routing');
  cmd('conf', 'no ipv6 unicast-routing', d => { d.v6routing = false; }, 'routing');
  cmd('if', 'ipv6 address <v6len>', (d, s, a) => setAddr(d, s, split6(a[0])));
  cmd('if', 'ipv6 address <v6len> eui-64', (d, s, a) => { const p = split6(a[0]); if (p.len !== 64) return err('% EUI-64 needs a /64 prefix.'); return setAddr(d, s, { ip: eui64(p.ip, macOf(d, s.ifc)), len: 64, eui: true }); });
  cmd('if', 'ipv6 address <v6> link-local', (d, s, a) => { const ip = show6(parse6(a[0])); if (!isLL(ip)) return err('% A link-local address starts with FE80.'); return setAddr(d, s, { ip, len: 64, ll: true }); });
  cmd('if', 'ipv6 address autoconfig', (d, s) => { const f = ifc(d, s); if (!canL3(d, f)) return bad(); f.v6auto = true; });
  cmd('if', 'ipv6 enable', (d, s) => { const f = ifc(d, s); if (!canL3(d, f)) return bad(); f.v6on = true; });
  cmd('if', 'no ipv6 address', (d, s) => { const f = ifc(d, s); f.v6 = []; f.v6auto = false; });
  cmd('if', 'ipv6 ospf <num> area <num>', (d, s, a) => { if (!d.ospf6Cfg || d.ospf6Cfg.pid !== +a[0]) d.ospf6Cfg = { pid: +a[0], rid: '', passive: [] }; ifc(d, s).ospf6 = { pid: +a[0], area: +a[1] }; if (!rid(d)) return err(`%OSPFv3-4-NORTRID: OSPFv3 process ${a[0]} could not pick a router-id, please configure manually`); }, 'routing');
  cmd('conf', 'ipv6 router ospf <num>', (d, s, a) => { if (!d.ospf6Cfg || d.ospf6Cfg.pid !== +a[0]) d.ospf6Cfg = { pid: +a[0], rid: '', passive: [] }; s.mode = 'ospf6'; }, 'routing');
  cmd('ospf6', 'router-id <ip>', (d, s, a) => { d.ospf6Cfg.rid = a[0]; });
  cmd('ospf6', 'passive-interface <if>', (d, s, a) => { d.ospf6Cfg.passive.push(a[0]); });
  cmd('ospf6', 'exit', (d, s) => { s.mode = 'conf'; });
  cmd('ospf6', 'end', (d, s) => { s.mode = 'priv'; });
  const addRoute = (d, pre, nh, ifn) => {
    const p = split6(pre), r = { net: net6(p.ip, p.len), len: p.len, nh: nh ? show6(parse6(nh)) : '', ifn: ifn || '' };
    if (r.nh && isLL(r.nh) && !r.ifn) return err('% Interface has to be specified for a link-local nexthop');
    d.routes6 = [...(d.routes6 || []).filter(o => !(o.net === r.net && o.len === r.len)), r];
  };
  cmd('conf', 'ipv6 route <v6len> <v6>', (d, s, a) => addRoute(d, a[0], a[1]), 'routing');
  cmd('conf', 'ipv6 route <v6len> <if>', (d, s, a) => addRoute(d, a[0], '', a[1]), 'routing');
  cmd('conf', 'ipv6 route <v6len> <if> <v6>', (d, s, a) => addRoute(d, a[0], a[2], a[1]), 'routing');
  cmd('conf', 'no ipv6 route <v6len> <v6>', (d, s, a) => { const p = split6(a[0]); d.routes6 = (d.routes6 || []).filter(o => !(o.net === net6(p.ip, p.len) && o.len === p.len)); }, 'routing');

  const EXEC = 'user priv', UP = t => t.toUpperCase();
  const names = d => Object.keys(d.ifs).sort(natural);
  cmd(EXEC, 'show ipv6 interface brief', d => names(d).map(n => { const f = d.ifs[n], mineHere = addrs(d).filter(a => a.n === n); return `${(n + ' ').padEnd(27)}[${f.shutdown ? 'administratively down' : f.proto ? 'up' : 'down'}/${f.proto ? 'up' : 'down'}]\n${mineHere.length ? mineHere.map(a => `    ${UP(a.ip)}`).join('\n') : '    unassigned'}`; }).join('\n'));
  cmd(EXEC, 'show ipv6 route', d => {
    const lines = [];
    for (const a of addrs(d)) if (!a.ll) lines.push(`C   ${UP(net6(a.ip, a.len))}/${a.len} [0/0]\n     via ${a.n}, directly connected`, `L   ${UP(a.ip)}/128 [0/0]\n     via ${a.n}, receive`);
    for (const r of d.routes6 || []) lines.push(`S   ${UP(r.net)}/${r.len} [1/0]\n     via ${r.nh ? UP(r.nh) : r.ifn + ', directly connected'}${r.nh && r.ifn ? ', ' + r.ifn : ''}`);
    for (const r of (d.ospf6 && d.ospf6.routes) || []) if (!(d.routes6 || []).some(s => s.net === r.net && s.len === r.len)) lines.push(`O   ${UP(r.net)}/${r.len} [110/${r.metric}]\n     via ${UP(r.nh)}, ${r.ifn}`);
    return `IPv6 Routing Table - default - ${lines.length + 1} entries\nCodes: C - Connected, L - Local, S - Static, O - OSPF Intra\n${lines.join('\n')}\nL   FF00::/8 [0/0]\n     via Null0, receive`;
  }, 'routing');
  cmd(EXEC, 'show ipv6 neighbors', d => 'IPv6 Address                              Age Link-layer Addr State Interface\n' + Object.entries(d.nd || {}).map(([ip, e]) => `${UP(ip).padEnd(42)}0   ${e.mac}  REACH ${short(e.n)}`).join('\n'));
  cmd(EXEC, 'show ipv6 ospf neighbor', d => '\n            OSPFv3 Router with ID (' + rid(d) + ')\n\nNeighbor ID     Pri   State           Interface\n' + ((d.ospf6 && d.ospf6.nbrs) || []).map(b => `${b.rid.padEnd(16)}1     ${(b.state + '/  -').padEnd(16)}${b.n}`).join('\n'), 'routing');

  function run(d, lines) { // the running configuration's IPv6 lines for one interface
    const f = d.ifs[lines];
    let o = '';
    for (const a of f.v6 || []) o += ` ipv6 address ${a.eui ? `${UP(net6(a.ip, 64))}/64 eui-64` : a.ll ? `${UP(a.ip)} link-local` : `${UP(a.ip)}/${a.len}`}\n`;
    if (f.v6auto) o += ' ipv6 address autoconfig\n';
    if (f.v6on) o += ' ipv6 enable\n';
    if (f.ospf6) o += ` ipv6 ospf ${f.ospf6.pid} area ${f.ospf6.area}\n`;
    return o;
  }
  const runGlobal = d => (d.v6routing ? 'ipv6 unicast-routing\n!\n' : '');
  const runTail = d => (d.routes6 || []).map(r => `ipv6 route ${UP(r.net)}/${r.len} ${[r.ifn, r.nh && UP(r.nh)].filter(Boolean).join(' ')}\n`).join('') + (d.ospf6Cfg ? `ipv6 router ospf ${d.ospf6Cfg.pid}\n${d.ospf6Cfg.rid ? ` router-id ${d.ospf6Cfg.rid}\n` : ''}${d.ospf6Cfg.passive.map(n => ` passive-interface ${n}\n`).join('')}!\n` : '');

  return { addrs, route, probe, ospfRun, runIf: run, runGlobal, runTail, any: () => devs.some(d => d.ospf6Cfg) };
}
