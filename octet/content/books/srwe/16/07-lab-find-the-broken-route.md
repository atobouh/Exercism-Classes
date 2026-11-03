+++
title = "Lab: find the broken route"
summary = "Someone built this network and left. Nothing reaches the far office. Every interface is up and every route is written — one of them is simply wrong."
lab = "srwe-16-find-the-broken-route"
links = ["srwe/16/01-following-a-packet-through-static-routes", "srwe/16/02-what-breaks-static-routes", "srwe/16/03-the-troubleshooting-toolkit"]
+++

Someone built this network, wrote every route, and left. Nothing reaches the far office. Every interface is up and the routing table looks full, which is what makes this worth practising: the fault is a next-hop address that does not exist on the link it is written for.

```lab
srwe-16-find-the-broken-route
```
