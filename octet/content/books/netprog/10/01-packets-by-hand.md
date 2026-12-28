+++
title = "Build and read packets"
summary = "IPv4, ICMP and ARP headers as bytes."
links = ["itn/08/03-the-ipv4-header", "itn/09/02-arp-request-and-reply", "itn/13/02-icmp-messages"]
+++

A header is a fixed arrangement of bytes. `struct` turns numbers into those bytes and back. In the format string, `B` is one byte, `H` two, and `4s` four raw bytes.

This builds a ping and reads it again without sending anything. Putting your own packets on the wire needs *raw sockets* and administrator rights, and Windows restricts them, so inspect real traffic with Wireshark instead.

```console packets.py
# Build and read real packet headers, byte by byte. Nothing is sent, so no
# administrator rights are needed.
import socket
import struct

def checksum(data):
    if len(data) % 2:
        data += b"\0"
    total = sum(struct.unpack(f"!{len(data) // 2}H", data))
    while total >> 16:                    # fold the carries back in
        total = (total & 0xFFFF) + (total >> 16)
    return ~total & 0xFFFF

def icmp_echo(ident, seq, body=b"hello"):
    header = struct.pack("!BBHHH", 8, 0, 0, ident, seq)
    total = checksum(header + body)
    return struct.pack("!BBHHH", 8, 0, total, ident, seq) + body

def ipv4(src, dst, payload, ttl=64, proto=1):
    def header(total):
        return struct.pack("!BBHHHBBH4s4s", 0x45, 0, 20 + len(payload), 0, 0,
                           ttl, proto, total, socket.inet_aton(src), socket.inet_aton(dst))
    return header(checksum(header(0))) + payload

def read_ipv4(packet):
    first, _, length, _, _, ttl, proto, _, src, dst = struct.unpack("!BBHHHBBH4s4s", packet[:20])
    size = (first & 0x0F) * 4             # header length is in 4-byte words
    return {"version": first >> 4, "ttl": ttl, "protocol": proto, "length": length,
            "src": socket.inet_ntoa(src), "dst": socket.inet_ntoa(dst),
            "payload": packet[size:length]}

def mac(raw):
    return ":".join(f"{b:02x}" for b in raw)

def read_arp(message):
    _, _, _, _, op, smac, sip, tmac, tip = struct.unpack("!HHBBH6s4s6s4s", message[:28])
    return {"op": {1: "request", 2: "reply"}.get(op, op),
            "sender": (mac(smac), socket.inet_ntoa(sip)),
            "target": (mac(tmac), socket.inet_ntoa(tip))}

if __name__ == "__main__":
    packet = ipv4("192.168.1.10", "192.168.1.1", icmp_echo(1, 1))
    print(packet.hex(" "))
    print(read_ipv4(packet))
```

```question
prompt = "What does the low half of the first IPv4 byte, 0x45, say?"
options = ["TTL 5", "A header of 5 words, which is 20 bytes", "Protocol 5", "Version 5"]
answer = 1
why = "The high half is the version, 4."
```

```question
prompt = "A router lowers the TTL. What else in the IPv4 header must it change?"
options = ["The source address", "The header checksum", "The protocol number", "The total length"]
answer = 1
why = "The checksum covers the header, TTL included."
```

```question
prompt = "Which protocol number in the IPv4 header means ICMP?"
options = ["1", "6", "17", "89"]
answer = 0
why = "6 is TCP, 17 is UDP, 89 is OSPF."
```
