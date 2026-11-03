+++
title = "Lab: who has that address"
summary = "Two LANs either side of a router. Set the PCs up, ping across, then read the ARP tables and see whose MAC address each PC actually holds."
lab = "itn-09-who-has-that-address"
links = ["itn/09/01-two-addresses-two-jobs", "itn/09/02-arp-request-and-reply", "itn/09/03-arp-across-a-router"]
+++

The point of this lab is one line of output. Set two PCs up either side of a router, ping across, then run `arp -a` on the sender. The MAC address it holds is the router's, not the far PC's, because a host only ever asks for the hardware address of something in its own subnet. Everything else is handed to the gateway.

```lab
itn-09-who-has-that-address
```
