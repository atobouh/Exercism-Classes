+++
title = "A chat server"
summary = "One thread for each client, and a lock around what they share."
links = ["netprog/02/01-server-and-client", "netprog/04/01-framing"]
+++

`recv` blocks, so one loop cannot wait on several clients. Give each client its own thread. The set of clients is shared between threads, so it is changed only while holding a lock.

Here a newline ends each message, the other common way to frame a stream. Run the server, then connect twice with `ncat 127.0.0.1 5002` or your own client.

```console chat_server.py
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
```

```question
prompt = "Why is there a lock around the set of clients?"
options = ["To encrypt messages", "Several threads change and read it", "TCP requires it", "To limit the number of clients"]
answer = 1
why = "Changing a set while another thread walks it raises an error or skips someone."
```

```question
prompt = "How does this server know where one message ends?"
options = ["Each recv is one message", "At a newline", "At a FIN", "By the length of the socket"]
answer = 1
why = "makefile reads line by line."
```
