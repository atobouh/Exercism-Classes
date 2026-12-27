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
