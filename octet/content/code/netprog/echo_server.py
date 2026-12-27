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
