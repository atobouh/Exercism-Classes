+++
title = "Lab: neighbours meet"
summary = "Two routers already speak OSPF across a shared segment. Bring a third into the area and watch the adjacencies form, the election run, and the routes arrive on their own."
lab = "ensa-01-neighbours-meet"
links = ["ensa/01/01-why-link-state", "ensa/01/02-ospf-features", "ensa/01/03-ospf-components"]
+++

Two routers already speak OSPF across a shared segment. Bring a third into area 0 and watch what happens on its own: adjacencies climb to FULL, a designated router is already sitting in the job, and routes to networks you never typed appear in the table. It also shows why IOS insists on a restart before a new router ID takes effect.

```lab
ensa-01-neighbours-meet
```
