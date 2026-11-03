+++
title = "Lab: two switches, one link"
summary = "A pair of switches out of the box. Name them, give each a management address on VLAN 1, link them, and reach one from the other."
lab = "srwe-01-two-switches-one-link"
links = ["srwe/01/01-from-power-on-to-prompt", "srwe/01/02-the-switch-management-interface", "srwe/01/03-duplex-speed-and-auto-mdix"]
+++

A switch is not managed through a physical port but through a switched virtual interface, and this lab makes that concrete. Console into each switch, give VLAN 1 an address, link the pair, and ping one from the other. The first ping may well fail: spanning tree has not finished deciding whether the new link is safe.

```lab
srwe-01-two-switches-one-link
```
