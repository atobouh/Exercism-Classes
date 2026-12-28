# A practice router that speaks SSH, so automation has something to log in to.
# It listens on your own computer only. Needs: pip install netmiko
import socket
import threading

import paramiko

USER, PASSWORD = "admin", "lab-password"  # practice values for this fake only
KEY = paramiko.RSAKey.generate(2048)

class Login(paramiko.ServerInterface):
    def check_auth_password(self, user, password):
        ok = (user, password) == (USER, PASSWORD)
        return paramiko.AUTH_SUCCESSFUL if ok else paramiko.AUTH_FAILED

    def check_channel_request(self, kind, chanid):
        return paramiko.OPEN_SUCCEEDED

    def check_channel_pty_request(self, *args):
        return True

    def check_channel_shell_request(self, channel):
        return True

class Router:
    def __init__(self):
        self.interfaces = {"GigabitEthernet0/0": "10.0.0.1"}

    def run(self, line, state):
        words = line.split()
        if not words:
            return ""
        if line == "configure terminal":
            state["mode"] = "(config)"
        elif line == "end":
            state["mode"] = ""
        elif words[0] == "interface" and state["mode"]:
            state["mode"], state["interface"] = "(config-if)", words[1]
        elif words[:2] == ["ip", "address"] and state["mode"] == "(config-if)":
            self.interfaces[state["interface"]] = words[2]
        elif line == "show ip interface brief":
            rows = [f"{name:<22} {ip}" for name, ip in self.interfaces.items()]
            return "Interface              IP-Address\r\n" + "\r\n".join(rows)
        elif words[0] != "terminal":
            return "% Invalid input detected"
        return ""

def session(channel, router):
    state, line = {"mode": "", "interface": ""}, ""
    prompt = lambda: f"R1{state['mode']}#"
    try:
        channel.send(prompt())
        while data := channel.recv(1024):
            for ch in data.decode(errors="ignore"):
                if ch in "\r\n":
                    channel.send("\r\n")
                    out = router.run(line.strip(), state)
                    channel.send((out + "\r\n" if out else "") + prompt())
                    line = ""
                else:
                    line += ch
                    channel.send(ch)          # a router echoes what you type
    except (EOFError, OSError):               # the client hung up
        pass

def listen(port=2222):
    return socket.create_server(("127.0.0.1", port))

def serve(server, router=None):
    router = router or Router()
    while True:
        try:
            conn, _ = server.accept()
        except OSError:
            return
        transport = paramiko.Transport(conn)
        transport.add_server_key(KEY)
        transport.start_server(server=Login())
        channel = transport.accept(20)
        if channel:
            threading.Thread(target=session, args=(channel, router), daemon=True).start()

if __name__ == "__main__":
    print("practice router on 127.0.0.1 port 2222")
    with listen() as s:
        serve(s)
