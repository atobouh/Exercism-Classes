+++
title = "HTTP and REST: talking to a controller"
summary = "Verbs, status codes, JSON and a token."
links = ["field/11/04-crud-and-http-verbs", "field/11/07-api-authentication"]
+++

Controllers such as Catalyst Center are managed over a *REST API*: you send HTTP requests to a URL and get JSON back. The verb says what to do: GET reads, PUT replaces, DELETE removes. The status code says how it went.

Here you run both ends. Start the server in one window and the client in another. The token travels in the `Authorization` header. It is a made-up practice value; a real one belongs in an environment variable, never in a file you share, and travels over HTTPS.

```console rest_server.py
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
```

```console rest_client.py
# Talk to the controller: GET, PUT and DELETE, with a token in a header.
import json
import urllib.error
import urllib.request

def call(method, path, body=None, token="lab-token", port=8000):
    request = urllib.request.Request(
        f"http://127.0.0.1:{port}{path}",
        method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=5) as r:
            text = r.read()
            return r.status, json.loads(text) if text else None
    except urllib.error.HTTPError as e:   # 4xx and 5xx arrive here
        return e.code, None

if __name__ == "__main__":
    print(call("GET", "/devices"))
    print(call("PUT", "/devices/S1", {"ip": "10.0.0.2", "role": "switch"}))
    print(call("GET", "/devices/S1"))
    print(call("DELETE", "/devices/S1"))
```

```question
prompt = "A request returns 401. What is wrong?"
options = ["The URL does not exist", "The request is not authenticated", "The server crashed", "The device already exists"]
answer = 1
why = "401 means missing or wrong credentials. 404 is a missing resource."
```

```question
prompt = "Which verb removes a device?"
options = ["GET", "PUT", "DELETE", "HEAD"]
answer = 2
why = "DELETE, often answered with 204 No Content."
```

```question
prompt = "A PUT returns 201 rather than 200. What happened?"
options = ["The resource was created", "The request failed", "Nothing changed", "The token expired"]
answer = 0
why = "201 Created."
```
