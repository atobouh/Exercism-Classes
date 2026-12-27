# Turn a name into addresses, the way every program does before it connects.
import socket

def addresses(name, port=80):
    found = socket.getaddrinfo(name, port, type=socket.SOCK_STREAM)
    return sorted({info[4][0] for info in found})

if __name__ == "__main__":
    for address in addresses("localhost"):
        print(address)
