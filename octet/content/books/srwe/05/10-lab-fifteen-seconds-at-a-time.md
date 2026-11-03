+++
title = "Lab: fifteen seconds at a time"
summary = "Plug in a port and watch spanning tree decide whether it is safe to use. Listening, learning, forwarding — and why portfast exists."
lab = "srwe-05-fifteen-seconds-at-a-time"
links = ["srwe/05/01-why-redundant-switches-loop", "srwe/05/02-how-stp-breaks-the-loop", "srwe/05/03-electing-the-root-bridge"]
+++

Spanning tree is easier to believe once you have waited for it. Plug a link in and watch the port light sit amber: fifteen seconds listening, fifteen more learning, and only then forwarding. Ping too early and it fails for a reason that has nothing to do with addressing.

```lab
srwe-05-fifteen-seconds-at-a-time
```
