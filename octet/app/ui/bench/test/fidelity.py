"""Does the simulator's output read like real IOS?

Each `show` command the bench prints is given to the parser that the open-source
ntc-templates project (https://github.com/networktocode/ntc-templates, Apache
2.0) wrote against output from real Cisco devices. A parser that fails, or finds
nothing, means the layout differs.

    pip install ntc_templates
    python3 app/ui/bench/test/fidelity.py
"""
import json
import subprocess
from pathlib import Path

from ntc_templates.parse import parse_output

# command -> the name its parser goes by; every one must return rows
CHECKED = {
    "show vlan brief": "show vlan", "show interfaces status": None, "show spanning-tree": None,
    "show mac address-table": None, "show etherchannel summary": None, "show cdp neighbors": None,
    "show interfaces switchport": None, "show version": None, "show interfaces": None,
    "show ip interface brief": None, "show ip route": None, "show ip ospf neighbor": None,
    "show ip ospf interface brief": None, "show standby brief": None, "show ip interface": None,
    "show access-lists": None, "show arp": None, "show cdp neighbors detail": None, "show clock": None,
}

captured = subprocess.run(["node", str(Path(__file__).with_name("fidelity.mjs"))], capture_output=True, text=True, check=True, encoding="utf-8")
outputs = json.loads(captured.stdout)

failed, checked = [], 0
for key, text in outputs.items():
    device, command = key.split("|")
    if command not in CHECKED:
        continue
    checked += 1
    try:
        if not parse_output(platform="cisco_ios", command=CHECKED[command] or command, data=text):
            failed.append(f"{device} {command}: the parser found nothing")
    except Exception as error:  # the parser says which line it choked on
        failed.append(f"{device} {command}: {str(error).strip().splitlines()[-1]}")

assert not failed, "output that doesn't read like IOS:\n" + "\n".join(failed)
print(f"fidelity: {checked} outputs read by the real-IOS parsers")
