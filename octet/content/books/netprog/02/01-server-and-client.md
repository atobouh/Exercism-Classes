+++
title = "A TCP server and client"
summary = "bind, listen, accept on one side; connect on the other."
links = ["itn/14/06-the-three-way-handshake", "netprog/01/01-what-a-socket-is"]
+++

A server does three things before any data moves: *bind* claims an address and port, *listen* starts queuing callers, and *accept* hands you one finished connection. The client only calls *connect*. The three-way handshake happens inside those calls.

Run the server in one window, then the client in another.

```console echo_server.py
# A TCP server that sends back whatever it receives.
import socket

def serve(server):
    conn, peer = server.accept()          # the three-way handshake is done here
    with conn:
        print("connected:", peer)
        while data := conn.recv(1024):    # b"" means the other side closed
            conn.sendall(data)

def listen(port=5000):
    server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    server.bind(("127.0.0.1", port))
    server.listen()
    return server

if __name__ == "__main__":
    with listen() as s:
        serve(s)
```

```console echo_client.py
# Connect, send a line, print the answer.
import socket

def ask(message, port=5000):
    with socket.create_connection(("127.0.0.1", port), timeout=5) as s:
        s.sendall(message)
        s.shutdown(socket.SHUT_WR)        # send FIN: nothing more from me
        reply = b""
        while data := s.recv(1024):
            reply += data
        return reply

if __name__ == "__main__":
    print(ask(b"hello\n"))
```

## Reading what happened

`recv` returning empty bytes means the other side sent a FIN. That is how the loop ends.

```question
prompt = "Which server call returns once a client has connected?"
options = ["bind", "listen", "accept", "sendall"]
answer = 2
why = "accept returns a new socket for that one client."
```

```question
prompt = "recv returns b\"\". What does it mean?"
options = ["No data yet, try again", "The other side closed its sending direction", "The packet was lost", "The port is filtered"]
answer = 1
why = "A blocking recv waits for data. Empty bytes only mean the peer has finished."
```

```question
prompt = "You start the server twice on the same port. What happens to the second?"
options = ["Both receive every client", "bind raises an error: the address is in use", "The first one stops", "It moves to another port by itself"]
answer = 1
why = "Only one listener can hold an address and port by default."
```
