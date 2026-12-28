+++
title = "IPv6 sockets"
summary = "The same calls, longer addresses."
links = ["field/08/01-the-ipv6-address-map", "netprog/02/01-server-and-client"]
+++

Very little changes: the address family is `AF_INET6`, the loopback is `::1`, and an address now comes with two extra values, the flow label and the scope. The scope matters for link-local addresses, which only mean something on one interface.

Python's `ipaddress` module sorts addresses into their types, which is good practice for the exam.

```console ipv6_echo.py
# The same ideas over IPv6. ::1 is your own computer.
import ipaddress
import socket

def listen(port=5006):
    return socket.create_server(("::1", port), family=socket.AF_INET6)

def serve(server):
    conn, peer = server.accept()
    with conn:
        conn.sendall(conn.recv(1024))     # peer has four parts, not two

def ask(message, port=5006):
    with socket.create_connection(("::1", port), timeout=5) as s:
        s.sendall(message)
        return s.recv(1024)

def describe(text):
    address = ipaddress.ip_address(text)
    for kind, test in [("loopback", address.is_loopback), ("link-local", address.is_link_local),
                       ("multicast", address.is_multicast), ("private or unique local", address.is_private)]:
        if test:
            return kind
    return "global"

if __name__ == "__main__":
    for a in ["::1", "fe80::1", "ff02::1", "fd00::1", "2606:4700::1111"]:
        print(a, describe(a))
    print(ipaddress.ip_address("2001:db8::1").exploded)
```

```question
prompt = "What is the IPv6 loopback address?"
options = ["127.0.0.1", "::1", "fe80::1", "ff02::1"]
answer = 1
why = "Every bit zero except the last."
```

```question
prompt = "Which of these is link-local?"
options = ["fd00::1", "ff02::1", "fe80::1", "2606:4700::1111"]
answer = 2
why = "fe80::/10. fd00:: is unique local and ff02:: is multicast."
```

```recall
front = "Why does a link-local address need a scope when you connect to it?"
back = "The same address range exists on every link, so you must say which interface."
```
