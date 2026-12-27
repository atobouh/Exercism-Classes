# Every program in the Network Programming book, run for real on this machine:
#   python3 content/code/netprog/test_netprog.py
import socket
import threading

import chat_server, echo_client, echo_server, framing, lookup, port_check, reliable, udp_time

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

print("netprog: all programs passed")
