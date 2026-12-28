+++
title = "Lab: choose the root bridge"
summary = "Set the root and backup root in a triangle."
lab = "srwe-05-choose-the-root"
links = ["srwe/05/01-why-redundant-switches-loop", "srwe/05/02-how-stp-breaks-the-loop", "srwe/05/03-electing-the-root-bridge"]
+++

Left alone, the switch with the lowest MAC address wins the election, which is usually the oldest one in the building. Choose the root yourself and watch the blocked port move.

```lab
srwe-05-choose-the-root
```
