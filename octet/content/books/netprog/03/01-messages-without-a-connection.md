+++
title = "UDP: messages without a connection"
summary = "No handshake, no order, no resending."
links = ["itn/14/04-udp-and-tcp-compared", "itn/14/09-udp-communication"]
+++

A UDP socket sends one *datagram* at a time to an address. Nothing is set up first and nothing is promised. Each `recvfrom` gives you one whole datagram and who sent it.

Because a lost datagram is silent, a client needs a timeout. Without one it can wait for ever.

```console udp_time.py
# A UDP server and client. No connection: each message stands alone.
import socket
import time

def server(port=5001):
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.bind(("127.0.0.1", port))
    return s

def answer_one(s):
    data, peer = s.recvfrom(1024)
    if data == b"time?":
        s.sendto(time.strftime("%H:%M:%S").encode(), peer)

def ask(port=5001):
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        s.settimeout(2)                   # UDP never tells you it was lost
        s.sendto(b"time?", ("127.0.0.1", port))
        return s.recvfrom(1024)[0].decode()

if __name__ == "__main__":
    with server() as s:
        while True:
            answer_one(s)
```

To ask it the time, run `python -c "import udp_time; print(udp_time.ask())"` in a second window.

```question
prompt = "Why does the client call settimeout?"
options = ["To make UDP reliable", "A lost datagram produces no error, so it must give up by itself", "To speed up the handshake", "To choose the port"]
answer = 1
why = "UDP gives no sign of loss."
```

```question
prompt = "Two sendto calls of 10 bytes each arrive. What does the first recvfrom(1024) return?"
options = ["20 bytes", "The first 10-byte datagram", "Any 10 bytes of the 20", "Nothing until both arrive"]
answer = 1
why = "UDP keeps message boundaries. TCP does not."
```
