+++
title = "Lab: three faults, one network"
summary = "Engineering cannot reach anything. There are three separate faults between them and the server, at three different layers. Work from the bottom up and fix them one at a time."
lab = "field-14-troubleshoot-any-network"
links = ["field/14/01-a-method-not-a-guess", "field/14/02-gathering-information", "field/14/03-layered-approaches"]
+++

Three independent faults sit between Engineering and the server, one at the switch, one at the router's subinterface, and one in the routing table. The ping to its own gateway fails, which tells you to start at the bottom. Fix one layer at a time and confirm each before you look at the next.

```lab
field-14-troubleshoot-any-network
```
