+++
title = "Lab: two links, one pipe"
summary = "Bundle two links with LACP so both carry traffic."
lab = "srwe-06-two-links-one-pipe"
links = ["srwe/06/04-configuring-etherchannel", "srwe/06/05-verifying-etherchannel", "srwe/06/06-troubleshooting-etherchannel"]
+++

Two cables join these switches and only one is working: spanning tree has blocked the other to stop a loop. Bundle them and the pair becomes one link that nothing needs to block. Then carry a VLAN across it.

```lab
srwe-06-two-links-one-pipe
```
