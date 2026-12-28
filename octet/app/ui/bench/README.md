# Octet Bench

A network lab for any web page. You plug real-looking cables into real-looking devices, the port lights tell the truth, and a console behaves like Cisco IOS. Octet uses it for its labs. Any course site can drop it into a page.

The whole kit is this folder. It has no dependencies, needs no build step and no server, and runs entirely in the browser.

| File | What it is |
| --- | --- |
| `index.js` | The entry point: import this. |
| `bench.js` | `<octet-bench>`, the web component: board, cables, console, brief. |
| `engine.js` | The network itself, with no drawing. It also runs in Node, a test or a grader. |
| `catalog.js` | Device models as data: ports, lights, buttons. Add your own here. |
| `faceplate.js` | Draws faceplates from the catalog, or from an image you supply. |
| `labs/` | Example labs. |
| `demo.html` | A page with one bench on it. |
| `test/engine.test.mjs` | `node test/engine.test.mjs` |

## Put a lab on a page

```html
<script type="module" src="/vendor/bench/index.js"></script>
<octet-bench style="height: 640px"></octet-bench>
<script type="module">
  const bench = document.querySelector('octet-bench')
  const lab = await (await fetch('/labs/office-online.json')).json()
  bench.load(lab)
  bench.addEventListener('bench-passed', e => myCourse.markDone(e.detail.lab))
</script>
```

Give the element a size. It fills it.

### Keep progress

`bench-change` fires after anything changes, with the whole bench as JSON. Store it wherever you like, and pass it back to `load`:

```js
bench.addEventListener('bench-change', e => localStorage.setItem(lab.id, JSON.stringify(e.detail.state)))
bench.load(lab, { state: JSON.parse(localStorage.getItem(lab.id)) })
```

### Events

| Event | `detail` | When |
| --- | --- | --- |
| `bench-change` | `{ lab, state, mode }` | Something changed: a cable, a config, a device moved. Debounced. `mode` says whose bench it is: `"build"` (the author's), `"play"` (a student's) or `"try"` (the author playing; don't keep it). |
| `bench-passed` | `{ lab, tasks, mode }` | Every task is done, the first time. Never fires in build mode. |
| `bench-edit` | `{ lab, title, summary, task }` | Build mode: the title, summary or tasks changed. Debounced. |
| `bench-start` | `{ lab, state }` | Build mode: **Use this as the starting point** was pressed. Give `state` back to `load` for a student. |
| `bench-back` | | The back button was pressed. It only shows if you set `back`. |

### Attributes

- `back="Back to the lesson"`: shows a back button with that label.
- `labels`: shows every port name from the start.
- `fast`: starts the clock at ten times speed, so spanning tree finishes in 3 seconds.
- `theme="light"`, `"dark"` or `"auto"`: the colours. `auto` follows the system. The default is dark.
- `layout="docked"`: the brief and the console become panes beside the board, and the tools become a bar along its top. Use this inside an app. The default layout floats them over the board, for a page.
- `context="Lab in chapter 2 of My course"`: a line under the title in the docked brief.
- `mode="build"`: the lab builder. See below.

### Build a lab

With `mode="build"` the brief becomes the builder, with two tabs:

- **Devices**: every model in the catalog, grouped by series (ISR 4000, ISR G2, Catalyst 2960...). Chips along the top narrow it to Routers, Switches, Layer 3, Hubs or End devices; the search box matches names and part numbers (`2960`, `ISR`); **Compact** swaps the faceplates for small icons. Enter in the search box adds the first match. Click one to add it, or drag it onto the board. Right-click a device on the board to rename, duplicate or delete it; deleting unplugs its cables. Consoles open without a console cable while you build.
- **Brief**: the title, the summary and the tasks. Each task's check is picked from menus filled from the board, and the task's text writes itself until you write your own. **Use this as the starting point** fires `bench-start`. **Try it as a student** plays the lab from that start; **Back to building** returns to the board you left.

```js
bench.setAttribute('mode', 'build')
bench.load({ id: 'my-lab', title: 'My lab', task: [] })      // an empty bench
bench.addEventListener('bench-change', e => e.detail.mode === 'build' && saveBoard(e.detail.state))
bench.addEventListener('bench-edit', e => saveBrief(e.detail))
bench.addEventListener('bench-start', e => saveStart(e.detail.state))
```

To play a built lab, load the lab with its start as the state: `bench.load(lab, { state: start })`. A saved state carries each device's model, so a lab needs no `[[device]]` list when it has a start.

### Watch a ping move

**Simulation** in the toolbar opens a panel in place of the cable tray. Choose a ping (who sends, and the address) or DHCP (which device asks for an address), and press **Send**. Envelopes travel the real cables, one step at a time: amber for ARP, blue for the echo request, green for the reply, with the VLAN tag written under any frame that crosses a trunk tagged. Play, pause, **Step**, and ½×, 1× or 2×.

Where the ping stops, a red ✕ sits on the cable or the device, with the reason: denied by an access list (which one, which line, which direction), no route, NAT out of addresses, no DHCP server or relay, a VLAN not allowed on a trunk, an access port in the wrong VLAN, a port shut down, spanning tree still listening, a missing subinterface, no clock rate, the wrong transceiver on a fiber. The list beside it says what every device did at each step, including which route it used (static or OSPF) and every NAT translation; click a step to open its frame's layers (Ethernet, 802.1Q, ARP, IPv4, ICMP).

The engine works the whole trip out first, without changing anything (`net.simulate`). When the animation ends, the bench does the ping for real, so ARP and MAC tables fill and a ping task can pass.

### Match your site

Every colour and font is a CSS custom property on the element, and custom properties reach inside it. Set any of them from your own stylesheet:

```css
octet-bench {
  --b-bench: #fbfaf7;      /* the board */
  --b-pane: #f6f4ef;       /* docked panes */
  --b-pop: #fff;           /* hover cards, menus, the cable tray */
  --b-line: #e6e2da;       /* hairlines */
  --b-ink: #2b2723; --b-ink2: #5c5650; --b-ink3: #7a736c;
  --b-you: #2f7a5f;        /* focus, done, the cable you're holding */
  --b-ui: "Inter", sans-serif; --b-mono: "JetBrains Mono", monospace; --b-book: Georgia, serif;
}
```

The fonts already follow `--f-ui`, `--f-ios` and `--f-book` if your page defines them. The device colours (metal, silk, LEDs) stay the same in every theme, like real gear.

### Methods

- `load(lab, { state })`: puts a lab on the bench and returns its engine.
- `snapshot()`: the bench as JSON.
- `fit()`: frames every device.
- `net`: the engine, for anything else.
- `simToggle(on)`: opens or closes the simulation panel.

## The lab format

A lab is a plain object, written as JSON or TOML. Octet's own labs are TOML files in `content/labs/`.

```toml
format = 1
id = "itn-02-office-online"
title = "Bring the office online"
summary = "One line under the title."
booted = false            # true: devices start powered on and converged

[[device]]
id = "R1"                 # also its hostname
model = "ISR4321"         # a key in the catalog
x = -280                  # where it sits; the bench frames everything
y = -250
config = """
interface g0/0/1
 no shutdown
"""                       # IOS lines applied at start, as if typed in configuration mode
modules = { NIM2 = "NIM-2T" }        # cards in slots (optional; the 1941 takes HWIC-2T in EHWIC0..1)
sfp = { "G0/0/0s" = "GLC-SX-MMD" }   # transceivers in SFP cages (optional; cages start empty)

[[device]]
id = "PC-A"
model = "PC"
ip = "192.168.10.10"
mask = "255.255.255.0"
gateway = "192.168.10.1"

[[cable]]                 # cables already plugged in
type = "straight"         # straight, cross, console, fiber, serial
a = "R1 G0/0/0"           # device id, then port key from the catalog
b = "S1 G0/1"
# dce = "R1 S0/1/0"       # serial only: which end is DCE (default: a)

[[task]]
text = "Give `G0/0/0` the address `192.168.10.1 255.255.255.0`."   # `code` and **bold** work
hint = "`interface g0/0/0`, then `ip address ...`"
check = { address = { device = "R1", iface = "g0/0/0", ip = "192.168.10.1", mask = "255.255.255.0", up = true } }
```

### Checks

| Check | Passes when |
| --- | --- |
| `{ console = "R1" }` | R1's console has been opened over a console cable. |
| `{ address = { device, iface, ip, mask, up } }` | That interface has that address. With `up`, it's also not shut down. |
| `{ pc = { device, ip, mask, gateway } }` | The PC is set that way. |
| `{ cabled = [["R1 G0/0/0", "S1"], ...] }` | Each port has a live link to that device. |
| `{ link = { a = "R1 G0/0/0", b = "S1 G0/1" } }` | That port links to that device, or to that exact port. |
| `{ vlan = { device, vlans = [10, 20] } }` | Those VLANs exist on the switch. |
| `{ trunk = { device, iface } }` | That switch port is a working trunk. |
| `{ tried = { from, to } }` | Someone pinged `to` from `from`, whatever happened. |
| `{ pinged = { from, to } }` | A ping from `from` to `to` succeeded. |
| `{ reach = { from, to } }` | A ping would succeed right now. Use this for fix-it labs. |
| `{ blocked = { from, to } }` | A ping would be stopped by an access list right now. |
| `{ dhcp = { device } }` | The device has an address from DHCP. |
| `{ ospf = { device, neighbors = 2 } }` | At least that many OSPF neighbors are FULL. |
| `{ route = { device, to, proto = "ospf" } }` | The device has a route to that address (from that protocol). |
| `{ nat = { device } }` | The router has translated something with NAT. |
| `{ etherchannel = { device, group, ports = 2, proto = "lacp" } }` | That many members of the channel group are bundled. With `configured = 2` instead, they only need to be in the group. |
| `{ portsec = { device, iface, max, violation, sticky, learned } }` | Port security is on, with whichever of those settings you list. |
| `{ violation = { device, iface } }` | That port's security has been violated. |
| `{ recovered = { device, iface } }` | It was violated and is up again. |
| `{ stproot = { device, vlan } }`, `{ stpblocked = { device, iface } }` | That switch is the root; that port blocks. |
| `{ bpduguard = { device, iface } }`, `{ errdisabled = { device, iface } }` | BPDU guard protects the port; the port has been err-disabled. |
| `{ hsrp = { device, group, ip, priority, preempt, state, took } }` (also `vrrp`) | The group is set that way; `took` means it took over from standby. |
| `{ sshready = { device } }`, `{ ssh = { from, to } }`, `{ sshonly = { device, acl } }` | SSH can work; someone logged in; Telnet is refused (and an access class applies). |
| `{ address6 = { device, ip, len } }`, `{ slaac = { device } }`, `{ route6 = { device, to, proto } }`, `{ ospf6 = { device, neighbors } }` | The IPv6 equivalents. |
| `{ wifi = { device } }` | The wireless client has joined an access point. |

## What the network does

- **Links:** a link comes up when both ends are plugged in, powered on and not shut down. It logs `%LINK` and `%LINEPROTO` messages like IOS.
- **Spanning tree:** a switch port listens for 15 seconds, then learns for 15, before it forwards. `spanning-tree portfast` skips this.
- **VLANs:** access and trunk ports, native VLAN, `switchport trunk allowed vlan` (lists, `add`, `remove`, `except`, `all`, `none`), and 802.1Q tagging, including router subinterfaces with `encapsulation dot1Q`.
- **Routing:** connected, static and default routes. ARP, so the first IOS ping shows `.!!!!`. MAC learning.
- **Neighbors and serial:** CDP neighbors. Serial links need `clock rate` on the DCE end.
- **Console and power:** consoles are reached only over a console cable (rollover to RJ45, or USB to mini-B) from a computer. Power and reload boot devices again.
- **Cards:** the ISR G2 routers (1941, 2901, 2911) ship with empty EHWIC slots, the ISR 4331 with empty NIM slots. Serial ports come with a HWIC-2T or NIM-2T, inserted with the router switched off, as on the real one. Right-click a slot.
- **Transceivers and fiber:** SFP cages start empty. A GLC-SX-MMD works over multimode fiber, a GLC-LH-SMD over single-mode; a link comes up only with the right transceiver at both ends. Transceivers are hot-swappable. Right-click a cage.
- **Hubs:** repeat every frame out of every other port. No VLANs, no spanning tree, no console.
- **EtherChannel:** `channel-group <n> mode on|active|passive|desirable|auto`, `interface port-channel`, `interface range`, `show etherchannel summary`. Members that don't negotiate stand alone (I); mismatched settings or `on` against a protocol suspends them (s). Two switches joined by several unbundled links forward on one and block the rest. Layer 2 bundles only.
- **Port security:** `switchport port-security` with `maximum`, `violation shutdown|restrict|protect` and sticky or fixed addresses. A shutdown violation leaves the port err-disabled until `shutdown` then `no shutdown`. `show port-security`, `… interface`, `… address`.
- **Spanning tree:** one tree per VLAN with `priority`, `root primary|secondary`, port `cost`, PortFast, BPDU guard, root guard, `rapid-pvst`, `show spanning-tree [vlan n]`.
- **HSRP and VRRP:** `standby` and `vrrp` with priority, preempt and (HSRP) tracking; `show standby [brief]`, `show vrrp brief`.
- **Logins:** `username`, RSA keys, `line vty` with `login local`, `transport input`, `access-class`; `ssh` and `telnet` from PCs and IOS.
- **IPv6:** global and link-local addresses, EUI-64, SLAAC, static routes, OSPFv3, `ping`, and the `show ipv6` commands. No DHCPv6, IPv6 access lists or OSPFv3 areas other than what a single area needs.
- **Configurations:** running and startup are separate. `write memory` or `copy run start` saves; a reload or power cycle loses what wasn't saved, and `reload` asks first. `show startup-config`, `erase startup-config`.
- **Sessions and output:** SSH and Telnet open a real session on the other device; `enable` asks for the secret; `show … | include|exclude|begin|section`.
- **Also modelled:** floating static routes, OSPF hello/dead timers, MTU and point-to-point type, CDP and LLDP on or off, DHCP snooping, dynamic ARP inspection, error-disable recovery. `node test/coverage.mjs` lists which common CCNA commands are still rejected.
- **Real IOS:** `toCML(net)` in `cml.js` writes a lab as a Cisco Modeling Labs topology (IOL routers, IOL-L2 switches, desktop hosts), with cabling, starting configurations and the tasks in the notes. Octet's **Export for CML** button saves it.
- **Fidelity:** `python3 test/fidelity.py` reads the bench's `show` output with the parsers [ntc-templates](https://github.com/networktocode/ntc-templates) wrote against real Cisco devices, and fails if one can't.
- **Loopbacks:** `interface loopback 0`, with /32 addresses.
- **OSPF:** `router ospf`, `network … area`, `router-id`, `passive-interface`, `default-information originate`, `ip ospf cost`/`priority`, `ip ospf <pid> area <n>` on an interface, `bandwidth`, `auto-cost reference-bandwidth`. Neighbors on the same subnet and area go FULL four seconds after they meet, with a DR and BDR on multi-access links; routes are shortest paths over interface costs, with OSPF's distance of 110 against static routes' 1. The router ID is chosen once, as on IOS. `show ip ospf neighbor`, `show ip ospf interface brief`, `show ip ospf`, `show ip protocols`, and `O`/`O*E2` lines in `show ip route`.
- **DHCP:** `ip dhcp pool` (`network`, `default-router`, `dns-server`, `domain-name`), `ip dhcp excluded-address`, and relaying with `ip helper-address`. End devices switch between Static and DHCP in their settings, or with `ipconfig /renew` and `/release`; with no server they give themselves a 169.254 address, as Windows does. `show ip dhcp binding`, `show ip dhcp pool`.
- **Access lists:** standard and extended, numbered (`access-list 10 …`, `access-list 101 …`) and named (`ip access-list standard|extended NAME`), with `host`, `any` and wildcards, applied with `ip access-group … in|out`. First match wins, then the implicit deny; counters count. A blocked ping gets "Destination net unreachable" on a PC and `U.U.U` on IOS. `show access-lists`, `show ip interface`.
- **NAT:** `ip nat inside`/`outside`, static (`ip nat inside source static`), dynamic from a pool (`ip nat pool`, `ip nat inside source list … pool`), and PAT (`… overload`, or `… interface … overload`). The router answers ARP for its global addresses. `show ip nat translations`, `show ip nat statistics`, `clear ip nat translation *`.
- **Wi-Fi:** access points broadcast an SSID with a WPA2 key, set in their settings; wireless clients (Wi-Fi laptop, smartphone, tablet) join the first access point with the same SSID and key. A dashed line on the board shows who joined whom; frames cross it in the simulation.
- **Layer 3 switches:** the Catalyst 3560 and 3650 route between SVIs and routed ports (`no switchport`) after `ip routing`, with static routes and `show ip route`.
- **The console:**
  - Modes, abbreviations, `?` help, Tab completion, `do`, and IOS errors with the caret.
  - Show commands: `show ip interface brief`, `show interfaces`, `show interfaces status`, `show interfaces trunk`, `show vlan brief`, `show running-config`, `show cdp neighbors`, `show mac address-table`, `show spanning-tree`, `show ip route`, `show arp`, `show controllers`.
  - PCs have a Windows command prompt: `ipconfig`, `ping`, `tracert`, `arp -a`.
  - Tips for learners: when a real command is typed in the wrong mode, the IOS error is followed by a short tip, such as "Type `enable` first". Set `tips = false` in the lab, or pass `{ tips: false }` to `createNetwork`, to show only what IOS shows.

It is a teaching network, not an emulator. A command it doesn't know gets a real IOS error rather than a made-up answer.

## The devices

| | Models |
| --- | --- |
| Routers | ISR 4221, 4321, 4331, 4351, 4451-X; ISR G2 1941, 2901, 2911; Catalyst 8200 and 8300 edge; ASR 1001-X |
| Switches | Catalyst 1000, 2960 (Plus, 24TT, 48TT, X), 9200L |
| Layer 3 switches | Catalyst 3560, 3650, 3850, 9300 (24 and 48 ports), 9500 core (25G SFP28 and 100G) |
| Security | ASA 5506-X, Firepower 1010 (here they take IOS-style commands: interfaces, routing, ACLs, NAT) |
| Wireless | Catalyst 9120AXI and Aironet 2802i access points, Catalyst 9800-L controller (a managed host here) |
| End devices | PC, laptop, Wi-Fi laptop, server, printer, IP phone 8841, smartphone, tablet; and a hub |
| Transceivers | 1000BASE-SX and LX, 10GBASE-SR and LR, 25GBASE-SR |

## Add a device

Any model is data in the catalog. The quickest way to add one is from a photo or drawing of its front panel: give the image, its size, and where each port sits on it.

```js
import { registerModel } from '/vendor/bench/index.js'

registerModel('C1111-8P', {
  kind: 'router',                      // router, switch or pc: how it behaves
  name: 'Cisco ISR 1111',
  image: '/img/c1111-front.png',       // drawn at w × h
  w: 600, h: 70,
  ports: [
    { key: 'G0/0/0', iface: 'GigabitEthernet0/0/0', type: 'eth', x: 120, y: 24, w: 22, h: 17, led: true },
    { key: 'CON', iface: 'console', type: 'con', x: 520, y: 24, w: 22, h: 17 },
  ],
})
```

Then use `model = "C1111-8P"` in a lab. Port types are `eth`, `sfp`, `serial`, `con` (RJ45 console), `usbcon` (USB mini-B console), `usb` (a computer's USB port), `com` (a PC's serial port) and `decor`. A model can also list card `slots`; see the ISRs in `catalog.js`.

## Run the engine on its own

```js
import { createNetwork } from './engine.js'
const net = createNetwork(lab, { booted: true })
net.plug('straight', 'PC-A NIC', 'S1 F0/1')
net.exec('R1', 'show ip interface brief')
net.tick(31000)                          // milliseconds
net.tasks()                              // [{ text, hint, done }]
net.simulate('PC-A', '192.168.20.10')   // { ok, frames, events, fail, steps }: the ping, frame by frame, changing nothing
```

## License

Part of Octet. See the repository for terms.
