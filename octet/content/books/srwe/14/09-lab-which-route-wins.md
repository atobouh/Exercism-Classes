+++
title = "Lab: which route wins"
summary = "Two routes that both cover the same address, one wider than the other. Write them both and watch the router pick the longer match every time."
lab = "srwe-14-which-route-wins"
links = ["srwe/14/01-what-a-router-decides", "srwe/14/02-longest-prefix-match", "srwe/14/03-forwarding-a-packet"]
+++

Two routes can both legitimately cover the same address. Write a /24 pointing one way and a /25 pointing the other, then send traffic to an address inside both. The router picks the longer prefix every time, whatever order you typed them in and whatever the metric says.

```lab
srwe-14-which-route-wins
```
