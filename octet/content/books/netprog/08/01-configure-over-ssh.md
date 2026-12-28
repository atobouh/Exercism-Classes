+++
title = "Configure a router from a script"
summary = "Netmiko logs in, types for you, and reads the result."
links = ["itn/16/08-enabling-ssh", "field/12/07-scripts-and-libraries"]
+++

Typing the same lines into twenty routers invites mistakes. *Netmiko* is a Python library that logs in over SSH and types for you. Install it with `pip install netmiko`.

You do not need real hardware. `fake_router.py` is a small practice router that understands a few commands. Run it first, then `automate.py` in another window.

Against real equipment, only use devices you manage, read the password with `getpass` and do not store it in the script.

```console fake_router.py
# A practice router that speaks SSH, so automation has something to log in to.
# It listens on your own computer only. Needs: pip install netmiko
import socket
import threading

import paramiko

USER, PASSWORD = "admin", "lab-password"  # practice values for this fake only
KEY = paramiko.RSAKey.generate(2048)

class Login(paramiko.ServerInterface):
    def check_auth_password(self, user, password):
        ok = (user, password) == (USER, PASSWORD)
        return paramiko.AUTH_SUCCESSFUL if ok else paramiko.AUTH_FAILED

    def check_channel_request(self, kind, chanid):
        return paramiko.OPEN_SUCCEEDED

    def check_channel_pty_request(self, *args):
        return True

    def check_channel_shell_request(self, channel):
        return True

class Router:
    def __init__(self):
        self.interfaces = {"GigabitEthernet0/0": "10.0.0.1"}

    def run(self, line, state):
        words = line.split()
        if not words:
            return ""
        if line == "configure terminal":
            state["mode"] = "(config)"
        elif line == "end":
            state["mode"] = ""
        elif words[0] == "interface" and state["mode"]:
            state["mode"], state["interface"] = "(config-if)", words[1]
        elif words[:2] == ["ip", "address"] and state["mode"] == "(config-if)":
            self.interfaces[state["interface"]] = words[2]
        elif line == "show ip interface brief":
            rows = [f"{name:<22} {ip}" for name, ip in self.interfaces.items()]
            return "Interface              IP-Address\r\n" + "\r\n".join(rows)
        elif words[0] != "terminal":
            return "% Invalid input detected"
        return ""

def session(channel, router):
    state, line = {"mode": "", "interface": ""}, ""
    prompt = lambda: f"R1{state['mode']}#"
    try:
        channel.send(prompt())
        while data := channel.recv(1024):
            for ch in data.decode(errors="ignore"):
                if ch in "\r\n":
                    channel.send("\r\n")
                    out = router.run(line.strip(), state)
                    channel.send((out + "\r\n" if out else "") + prompt())
                    line = ""
                else:
                    line += ch
                    channel.send(ch)          # a router echoes what you type
    except (EOFError, OSError):               # the client hung up
        pass

def listen(port=2222):
    return socket.create_server(("127.0.0.1", port))

def serve(server, router=None):
    router = router or Router()
    while True:
        try:
            conn, _ = server.accept()
        except OSError:
            return
        transport = paramiko.Transport(conn)
        transport.add_server_key(KEY)
        transport.start_server(server=Login())
        channel = transport.accept(20)
        if channel:
            threading.Thread(target=session, args=(channel, router), daemon=True).start()

if __name__ == "__main__":
    print("practice router on 127.0.0.1 port 2222")
    with listen() as s:
        serve(s)
```

```console automate.py
# Log in over SSH, change the configuration, and check that it took.
# Run fake_router.py first. Needs: pip install netmiko
from netmiko import ConnectHandler

def configure(port=2222, host="127.0.0.1", username="admin", password="lab-password"):
    router = {"device_type": "cisco_ios", "host": host, "port": port,
              "username": username, "password": password}
    with ConnectHandler(**router) as conn:
        conn.send_config_set(["interface loopback0", "ip address 1.1.1.1 255.255.255.255"])
        return conn.send_command("show ip interface brief")

if __name__ == "__main__":
    print(configure())
```

```question
prompt = "Why does the script run a show command after configuring?"
options = ["SSH requires it", "To verify the change actually took effect", "To save the configuration", "To close the session"]
answer = 1
why = "Automation that does not check can fail on many devices at once without anyone noticing."
```

```question
prompt = "Where should a real device password come from?"
options = ["Written in the script", "Asked for when run, or read from a secrets store", "The file name", "A comment"]
answer = 1
why = "A script gets copied and shared."
```

```recall
front = "What does send_config_set do that send_command does not?"
back = "It enters configuration mode, types the lines, and leaves it."
```
