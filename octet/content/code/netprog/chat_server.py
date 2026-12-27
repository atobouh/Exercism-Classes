# Many clients at once: one thread each, every line sent on to the others.
import socket
import threading

clients = set()
lock = threading.Lock()

def handle(conn):
    with lock:
        clients.add(conn)
    try:
        for line in conn.makefile("rb"):
            with lock:
                for other in clients - {conn}:
                    other.sendall(line)
    finally:
        with lock:
            clients.discard(conn)
        conn.close()

def serve(server):
    while True:
        try:
            conn, _ = server.accept()
        except OSError:                   # the server socket was closed
            return
        threading.Thread(target=handle, args=(conn,), daemon=True).start()

if __name__ == "__main__":
    with socket.create_server(("127.0.0.1", 5002)) as s:
        serve(s)
