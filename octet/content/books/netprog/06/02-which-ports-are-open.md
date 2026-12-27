+++
title = "Which ports are open"
summary = "Check what is listening on your own computer."
links = ["itn/14/05-port-numbers", "itn/16/09-disabling-unused-services"]
+++

A TCP connect that succeeds means something accepted it. Checking your own machine is a good habit when hardening it: every open port is a service you should be able to name.

Only check computers you own or have written permission to test.

```console port_check.py
# Which TCP ports are open on your own computer? A connect that succeeds means
# something is listening. Only check machines you own or are allowed to test.
import socket

def is_open(port, host="127.0.0.1"):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.3)
        return s.connect_ex((host, port)) == 0

def open_ports(ports):
    return [p for p in ports if is_open(p)]

if __name__ == "__main__":
    print(open_ports([22, 80, 443, 5000, 5002]))
```

```question
prompt = "connect_ex returns 0. What does that tell you?"
options = ["The port is closed", "The handshake completed, so a service is listening", "A firewall dropped the packet", "The host is down"]
answer = 1
why = "0 means success."
```

```question
prompt = "You find a port open that you cannot explain. What is the sensible next step?"
options = ["Ignore it", "Find which program owns it, and stop it if it is not needed", "Open more ports", "Restart the switch"]
answer = 1
why = "On Windows `netstat -ano`, on Linux `ss -ltnp`, show the owning process."
```
