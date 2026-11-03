+++
title = "Lab: routing on the switch itself"
summary = "No router at all. Two VLANs on one Layer 3 switch, a virtual interface for each, and the one command that makes a switch route."
lab = "srwe-04-routing-on-the-switch-itself"
links = ["srwe/04/01-why-vlans-need-a-router", "srwe/04/02-how-router-on-a-stick-works", "srwe/04/03-configuring-router-on-a-stick"]
+++

No router anywhere on this bench. Two VLANs live on one Layer 3 switch, and you give each of them a virtual interface to act as its gateway. Both interfaces come up, the addresses are right, and traffic still will not cross until you turn routing on — which is the lesson.

```lab
srwe-04-routing-on-the-switch-itself
```
