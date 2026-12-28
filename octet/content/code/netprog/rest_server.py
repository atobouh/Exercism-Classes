# A pretend network controller with a REST API, on your own computer.
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

TOKEN = "lab-token"                       # a practice value, not a real secret
devices = {"R1": {"ip": "10.0.0.1", "role": "router"}}

class Api(BaseHTTPRequestHandler):
    def reply(self, status, body=None):
        data = json.dumps(body).encode() if body is not None else b""
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def allowed(self):
        if self.headers.get("Authorization") == f"Bearer {TOKEN}":
            return True
        self.reply(401, {"error": "missing or wrong token"})
        return False

    def do_GET(self):                     # read
        if not self.allowed():
            return
        if self.path == "/devices":
            return self.reply(200, devices)
        name = self.path.removeprefix("/devices/")
        if name in devices:
            return self.reply(200, devices[name])
        self.reply(404, {"error": "no such device"})

    def do_PUT(self):                     # create or replace
        if not self.allowed():
            return
        name = self.path.removeprefix("/devices/")
        size = int(self.headers.get("Content-Length", 0))
        status = 200 if name in devices else 201
        devices[name] = json.loads(self.rfile.read(size))
        self.reply(status, devices[name])

    def do_DELETE(self):
        if not self.allowed():
            return
        found = devices.pop(self.path.removeprefix("/devices/"), None)
        self.reply(204 if found else 404)

    def log_message(self, *args):         # stay quiet
        pass

def make(port=8000):
    return ThreadingHTTPServer(("127.0.0.1", port), Api)

if __name__ == "__main__":
    make().serve_forever()
