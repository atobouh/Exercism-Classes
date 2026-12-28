# The same ideas over IPv6. ::1 is your own computer.
import ipaddress
import socket

def listen(port=5006):
    return socket.create_server(("::1", port), family=socket.AF_INET6)

def serve(server):
    conn, peer = server.accept()
    with conn:
        conn.sendall(conn.recv(1024))     # peer has four parts, not two

def ask(message, port=5006):
    with socket.create_connection(("::1", port), timeout=5) as s:
        s.sendall(message)
        return s.recv(1024)

def describe(text):
    address = ipaddress.ip_address(text)
    for kind, test in [("loopback", address.is_loopback), ("link-local", address.is_link_local),
                       ("multicast", address.is_multicast), ("private or unique local", address.is_private)]:
        if test:
            return kind
    return "global"

if __name__ == "__main__":
    for a in ["::1", "fe80::1", "ff02::1", "fd00::1", "2606:4700::1111"]:
        print(a, describe(a))
    print(ipaddress.ip_address("2001:db8::1").exploded)
