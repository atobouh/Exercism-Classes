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
