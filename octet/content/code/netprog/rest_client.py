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
