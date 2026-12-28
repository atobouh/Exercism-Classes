# Every program in the Network Programming book, run for real on this machine:
#   python3 content/code/netprog/test_netprog.py
import os
import socket
import tempfile
import threading

import automate, chat_server, echo_client, echo_server, fake_router, framing, ipv6_echo, lookup
import make_cert, packets, port_check, reliable, rest_client, rest_server, tls_echo, udp_time

def in_background(fn, *args):
    t = threading.Thread(target=fn, args=args, daemon=True)
    t.start()
    return t

assert "127.0.0.1" in lookup.addresses("localhost")

with echo_server.listen(0) as s:
    port = s.getsockname()[1]
    assert port_check.open_ports([port]) == [port]
with echo_server.listen(0) as s:
    in_background(echo_server.serve, s)
    assert echo_client.ask(b"hello\n" * 500, s.getsockname()[1]) == b"hello\n" * 500

with udp_time.server(0) as s:
    in_background(udp_time.answer_one, s)
    assert len(udp_time.ask(s.getsockname()[1])) == 8

a, b = socket.socketpair()
framing.send_message(a, b"one"); framing.send_message(a, b"two")
assert [framing.read_message(b), framing.read_message(b)] == [b"one", b"two"]
a.close(); b.close()

rx = socket.socket(socket.AF_INET, socket.SOCK_DGRAM); rx.bind(("127.0.0.1", 0))
tx = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
drops = iter([True, False, True] + [False] * 100)
out = []
t = in_background(lambda: out.extend(reliable.receive(rx, 3, lambda: next(drops))))
reliable.send(tx, [b"a", b"b", b"c"], rx.getsockname())
t.join(5)
assert out == [b"a", b"b", b"c"], out

with socket.create_server(("127.0.0.1", 0)) as s:
    in_background(chat_server.serve, s)
    one = socket.create_connection(s.getsockname(), timeout=5)
    two = socket.create_connection(s.getsockname(), timeout=5)
    while len(chat_server.clients) < 2:
        pass
    one.sendall(b"hi all\n")
    assert two.recv(100) == b"hi all\n"
    one.close(); two.close()

api = rest_server.make(0)
in_background(api.serve_forever)
p = api.server_address[1]
assert rest_client.call("GET", "/devices", port=p)[0] == 200
assert rest_client.call("GET", "/devices", token="wrong", port=p)[0] == 401
assert rest_client.call("PUT", "/devices/S1", {"ip": "10.0.0.2"}, port=p)[0] == 201
assert rest_client.call("GET", "/devices/S1", port=p) == (200, {"ip": "10.0.0.2"})
assert rest_client.call("DELETE", "/devices/S1", port=p) == (204, None)
assert rest_client.call("GET", "/devices/S1", port=p)[0] == 404
api.shutdown()

with fake_router.listen(0) as s:
    in_background(fake_router.serve, s)
    table = automate.configure(port=s.getsockname()[1])
    assert "loopback0" in table and "1.1.1.1" in table, table

with tempfile.TemporaryDirectory() as folder:
    cert, key = os.path.join(folder, "cert.pem"), os.path.join(folder, "key.pem")
    make_cert.make(cert, key)
    with socket.create_server(("127.0.0.1", 0)) as s:
        in_background(tls_echo.serve, s, cert, key)
        assert tls_echo.ask(b"secret", s.getsockname()[1], cert) == b"secret"

packet = packets.ipv4("192.168.1.10", "192.168.1.1", packets.icmp_echo(1, 1))
assert packets.checksum(packet[:20]) == 0 and packets.checksum(packet[20:]) == 0
seen = packets.read_ipv4(packet)
assert (seen["src"], seen["ttl"], seen["protocol"]) == ("192.168.1.10", 64, 1)
arp = bytes.fromhex("0001080006040001" + "020000000001" + "c0a8010a" + "000000000000" + "c0a80101")
assert packets.read_arp(arp)["op"] == "request" and packets.read_arp(arp)["target"][1] == "192.168.1.1"

assert [ipv6_echo.describe(a) for a in ["::1", "fe80::1", "ff02::1", "fd00::1"]] == ["loopback", "link-local", "multicast", "private or unique local"]
try:
    server6 = ipv6_echo.listen(0)
except OSError:
    print("netprog: this machine has no IPv6, so the IPv6 echo was skipped")
else:
    with server6 as s:
        in_background(ipv6_echo.serve, s)
        assert ipv6_echo.ask(b"six", s.getsockname()[1]) == b"six"

print("netprog: all programs passed")
