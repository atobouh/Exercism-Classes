+++
title = "TCP has no messages"
summary = "Put a length in front, and read until you have it all."
links = ["itn/14/07-sequence-and-acknowledgment", "netprog/02/01-server-and-client"]
+++

Send `one` and then `two` over TCP, and the receiver may get `onetwo`, or `on` and then `etwo`. TCP delivers bytes in order, not your messages. Almost every first network program gets this wrong, and works until the network is slow.

The usual fix is a *length prefix*: four bytes saying how long the body is, then the body. `!I` means an unsigned 4-byte number in network byte order, most significant byte first.

```console framing.py
# TCP is a stream of bytes, not messages. Put a length in front of each one.
import struct

def send_message(sock, body):
    sock.sendall(struct.pack("!I", len(body)) + body)   # 4 bytes, network order

def read_exactly(sock, n):
    buf = b""
    while len(buf) < n:                   # one recv may return only part
        data = sock.recv(n - len(buf))
        if not data:
            raise ConnectionError("closed in the middle of a message")
        buf += data
    return buf

def read_message(sock):
    (size,) = struct.unpack("!I", read_exactly(sock, 4))
    if size > 1_000_000:                  # never trust a length from the wire
        raise ValueError("message too large")
    return read_exactly(sock, size)
```

```question
prompt = "One side calls sendall twice. How many recv calls will the other side need?"
options = ["Exactly two", "Exactly one", "It depends: TCP does not keep message boundaries", "One per byte"]
answer = 2
why = "The stream can be split or joined anywhere."
```

```question
prompt = "Why does read_message refuse a huge length?"
options = ["TCP cannot carry it", "A bad or hostile sender could make the program reserve far too much memory", "struct cannot unpack it", "It would break the handshake"]
answer = 1
why = "Anything read from the network is untrusted input."
```

```recall
front = "What does read_exactly do that a single recv does not?"
back = "It keeps reading until it has all n bytes, or raises if the connection closes first."
```
