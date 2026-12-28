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
