+++
title = "Build reliability on UDP"
summary = "Sequence numbers, acknowledgments and resending, in thirty lines."
links = ["itn/14/07-sequence-and-acknowledgment", "netprog/03/01-messages-without-a-connection"]
+++

This is the heart of TCP, small enough to read. Number each piece. Send it and wait. If no acknowledgment comes in time, send it again. The receiver acknowledges everything but keeps only what is new, so a resend after a lost acknowledgment is not stored twice.

`receive` takes a `lose` function so that you can drop packets on purpose and watch it recover.

```console reliable.py
# Stop-and-wait: the core of TCP's reliability, built on top of UDP.
# Each piece carries a sequence number and is resent until it is acknowledged.
import socket

def send(sock, pieces, to, tries=20):
    sock.settimeout(0.2)
    for seq, piece in enumerate(pieces):
        packet = seq.to_bytes(4, "big") + piece
        for _ in range(tries):
            sock.sendto(packet, to)
            try:
                ack, _ = sock.recvfrom(16)
            except socket.timeout:
                continue                  # lost on the way there or back: resend
            if int.from_bytes(ack, "big") == seq:
                break
        else:
            raise ConnectionError(f"no answer for piece {seq}")

def receive(sock, count, lose=lambda: False):
    got = []
    while len(got) < count:
        packet, peer = sock.recvfrom(2048)
        if lose():                        # pretend the network dropped it
            continue
        seq = int.from_bytes(packet[:4], "big")
        if seq == len(got):               # new data; anything else is a repeat
            got.append(packet[4:])
        sock.sendto(seq.to_bytes(4, "big"), peer)
    return got
```

Real TCP does better: it sends a whole *window* of data before waiting, adjusts the timeout to the path, and slows down when the network is congested.

```question
prompt = "The data arrives but the acknowledgment is lost. What happens next?"
options = ["The transfer fails", "The sender resends; the receiver acknowledges again and discards the copy", "The receiver stores the piece twice", "The sender skips to the next piece"]
answer = 1
why = "The sequence number marks it as a repeat."
```

```question
prompt = "What limits the speed of stop-and-wait on a long path?"
options = ["Only one piece is in flight per round trip", "UDP headers are too large", "Sequence numbers run out at once", "The receiver cannot acknowledge quickly"]
answer = 0
why = "A sliding window fixes this."
```
