+++
title = "What a socket is"
summary = "The handle a program uses to talk over the network."
links = ["itn/14/05-port-numbers", "itn/15/05-dns"]
+++

The network stack, including TCP, is code inside your operating system. Your program does not build segments. It asks the system for a *socket*, and reads and writes through it.

A connection is identified by four things: source address, source port, destination address and destination port. A server listens on a known port; the system picks a temporary port for the client.

## Setting up

Install Python 3 from python.org. Save each program in one folder under the file name shown above it, then run it with `python lookup.py` (on Linux and macOS, `python3`). Everything here talks only to your own computer, at `127.0.0.1`.

## Names first

Before a program connects, it turns a name into addresses. That is the DNS you studied, one function call away.

```console lookup.py
# Turn a name into addresses, the way every program does before it connects.
import socket

def addresses(name, port=80):
    found = socket.getaddrinfo(name, port, type=socket.SOCK_STREAM)
    return sorted({info[4][0] for info in found})

if __name__ == "__main__":
    for address in addresses("localhost"):
        print(address)
```

```question
prompt = "Which part of the computer builds the TCP segments when a Python program calls sendall?"
options = ["The program itself", "The operating system", "The switch", "The DNS server"]
answer = 1
why = "The program hands bytes to a socket. The system does the segmenting, numbering and resending."
```

```question
prompt = "What picks the source port of an ordinary client connection?"
options = ["The server", "The operating system", "The router", "The programmer must always choose it"]
answer = 1
why = "The system assigns a temporary port from a high range."
```

```recall
front = "What four values identify a TCP connection?"
back = "Source address, source port, destination address, destination port."
```
