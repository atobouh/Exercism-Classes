# The echo server again, encrypted. Run make_cert.py first.
import socket
import ssl

def serve(server, cert="cert.pem", key="key.pem"):
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(cert, key)
    conn, _ = server.accept()
    with context.wrap_socket(conn, server_side=True) as secure:
        secure.sendall(secure.recv(1024))

def ask(message, port=5443, cafile="cert.pem", name="localhost"):
    # trust exactly this certificate, and check the name on it
    context = ssl.create_default_context(cafile=cafile)
    with socket.create_connection(("127.0.0.1", port), timeout=5) as raw:
        with context.wrap_socket(raw, server_hostname=name) as secure:
            secure.sendall(message)
            return secure.recv(1024)

if __name__ == "__main__":
    with socket.create_server(("127.0.0.1", 5443)) as s:
        serve(s)
