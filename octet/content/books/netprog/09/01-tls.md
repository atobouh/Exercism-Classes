+++
title = "Encrypt it with TLS"
summary = "A certificate, a handshake, and a name that must match."
links = ["netprog/02/01-server-and-client", "itn/15/03-web-http-https"]
+++

Everything you sent so far crossed the network readable. *TLS* encrypts a TCP connection and proves who the server is with a *certificate*.

Real certificates are signed by an authority your computer already trusts. For practice you make one that signs itself, and tell the client to trust exactly that one. Run `make_cert.py`, then `tls_echo.py`, then in another window `python -c "import tls_echo; print(tls_echo.ask(b'hi'))"`.

Never switch certificate checking off to make an error go away: without it, you cannot tell who you are talking to.

```console make_cert.py
# A certificate for practice: it names "localhost" and signs itself.
# Needs: pip install cryptography  (netmiko already brings it)
import datetime

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID

def make(cert_file="cert.pem", key_file="key.pem"):
    key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "localhost")])
    now = datetime.datetime.now(datetime.timezone.utc)
    cert = (x509.CertificateBuilder()
            .subject_name(name).issuer_name(name)
            .public_key(key.public_key())
            .serial_number(x509.random_serial_number())
            .not_valid_before(now)
            .not_valid_after(now + datetime.timedelta(days=30))
            .add_extension(x509.SubjectAlternativeName([x509.DNSName("localhost")]), False)
            .add_extension(x509.BasicConstraints(ca=True, path_length=None), True)
            .sign(key, hashes.SHA256()))
    with open(cert_file, "wb") as f:
        f.write(cert.public_bytes(serialization.Encoding.PEM))
    with open(key_file, "wb") as f:
        f.write(key.private_bytes(serialization.Encoding.PEM,
                serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))

if __name__ == "__main__":
    make()
    print("wrote cert.pem and key.pem")
```

```console tls_echo.py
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
```

```question
prompt = "What does checking the certificate protect against?"
options = ["Packet loss", "Talking to an impostor while believing it is the server", "Slow links", "Full buffers"]
answer = 1
why = "Encryption without identity can be encryption to the wrong party."
```

```question
prompt = "The client asks for name \"router1\" but the certificate says \"localhost\". What happens?"
options = ["It connects without encryption", "The handshake fails", "The name is ignored", "The server renames itself"]
answer = 1
why = "The name check fails before any data is sent."
```
