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
