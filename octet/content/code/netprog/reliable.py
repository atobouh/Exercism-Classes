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
