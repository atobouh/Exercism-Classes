+++
title = "Lab: OSPF across three routers"
summary = "A triangle of routers with an office at each end. Addresses are in place and not one route is written. Turn on OSPF and let the network work itself out."
lab = "ensa-02-ospf-across-three-routers"
links = ["ensa/02/01-the-reference-topology", "ensa/02/02-router-id", "ensa/02/03-network-command"]
+++

A triangle of routers with an office at each end, every address already in place and not one route written. Turn OSPF on everywhere, confirm the adjacencies, then make the office interfaces passive so the LANs stay advertised without carrying hellos they have no use for.

```lab
ensa-02-ospf-across-three-routers
```
