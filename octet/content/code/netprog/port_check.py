# Which TCP ports are open on your own computer? A connect that succeeds means
# something is listening. Only check machines you own or are allowed to test.
import socket

def is_open(port, host="127.0.0.1"):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.3)
        return s.connect_ex((host, port)) == 0

def open_ports(ports):
    return [p for p in ports if is_open(p)]

if __name__ == "__main__":
    print(open_ports([22, 80, 443, 5000, 5002]))
