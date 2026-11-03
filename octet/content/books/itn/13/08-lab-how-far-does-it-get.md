+++
title = "Lab: how far does it get"
summary = "A ping that fails across two routers. Use what ICMP tells you, find the hop with no way back, and write the two routes that fix it."
lab = "itn-13-how-far-does-it-get"
links = ["itn/13/01-the-network-talks-back", "itn/13/02-icmp-messages", "itn/13/03-ping"]
+++

A ping that fails is not a dead end, it is evidence. Run `tracert` and read which hop answered last: that is the final router with a route. Then write the two routes the path needs, one in each direction, and watch the trace run all the way through.

```lab
itn-13-how-far-does-it-get
```
