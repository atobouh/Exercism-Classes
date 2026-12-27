+++
title = "Build it: shout back"
summary = "Change the echo server so it answers in capitals."
links = ["netprog/02/01-server-and-client"]
+++

Write it yourself before reading on. Start from the echo server and change one line, so that `hello` comes back as `HELLO`.

Then try two harder things: make the server handle a second client after the first leaves, and print how many bytes each client sent.

## Hints

`bytes` has an `upper()` method. To serve again, call `accept` in a loop around the connection code.

```recall
front = "Which call do you repeat to serve one client after another?"
back = "accept, in a loop."
```
