+++
title = "Storm control and RA guard"
summary = "Limit floods on a port, and stop hosts from pretending to be an IPv6 router."
links = ["srwe/11/06-dhcp-snooping", "srwe/08/02-router-advertisements-and-flags"]
+++

## Storm control

A broadcast storm fills every link in a VLAN. *Storm control* measures broadcast, multicast or unknown unicast traffic arriving on a port and drops it once it passes a threshold.

```console
S1(config-if)# storm-control broadcast level 20.00
S1(config-if)# storm-control action shutdown
S1# show storm-control
```

The level is a percentage of the port bandwidth. By default the switch drops the excess; `action shutdown` error-disables the port instead, and `action trap` sends an SNMP trap.

## RA guard

IPv6 hosts trust Router Advertisements. A rogue device that sends them can become the default gateway for the whole segment. *RA guard* drops advertisements that arrive on host ports.

```console
S1(config-if)# ipv6 nd raguard
```

It is the IPv6 counterpart in spirit to DHCP snooping: ports that face hosts may not act as infrastructure.

```question
prompt = "What does RA guard stop?"
options = ["Rogue DHCPv4 servers", "Rogue IPv6 router advertisements from host ports", "MAC table flooding", "VLAN hopping"]
answer = 1
why = "It filters Router Advertisements where no router should be."
```

```question
prompt = "An access port receives a flood of broadcasts. Which feature limits it?"
options = ["Port security", "Storm control", "BPDU guard", "Dynamic ARP inspection"]
answer = 1
why = "Storm control rate-limits broadcast, multicast and unknown unicast."
```

```command
prompt = "Suppress broadcasts above 20 percent of bandwidth on the current port."
mode = "S1(config-if)#"
answer = ["storm-control broadcast level 20", "storm-control broadcast level 20.00"]
why = "The level is a percentage of the port speed."
```
