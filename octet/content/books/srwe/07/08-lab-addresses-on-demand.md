+++
title = "Lab: addresses on demand"
summary = "Two offices, one DHCP server. Build a pool for the local LAN, then relay the remote office's requests across the link to the same router."
lab = "srwe-07-addresses-on-demand"
links = ["srwe/07/01-why-hosts-ask-for-addresses", "srwe/07/02-dora-step-by-step", "srwe/07/03-configuring-an-ios-dhcp-server"]
+++

Both PCs have given themselves a 169.254 address, which is what a Windows machine does when nothing answers. Build a pool for the local office and the first one works at once. The remote office is harder: a DHCP request is a broadcast, and a broadcast does not cross a router unless you relay it.

```lab
srwe-07-addresses-on-demand
```
