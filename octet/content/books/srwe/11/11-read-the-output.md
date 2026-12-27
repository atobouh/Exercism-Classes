+++
title = "Read the output: port security"
summary = "Exam-style questions on a port that shut itself down."
links = ["srwe/11/02-enabling-port-security", "srwe/11/03-aging-and-violation-modes", "srwe/11/04-recovering-err-disabled-ports"]
+++

Read the status before the options.

```question
prompt = "A new laptop was plugged into Fa0/1 and has no connectivity. What happened?"
exhibit = '''
S1#show port-security interface f0/1
Port Security              : Enabled
Port Status                : Secure-shutdown
Violation Mode             : Shutdown
Maximum MAC Addresses      : 1
Total MAC Addresses        : 1
Sticky MAC Addresses       : 1
Security Violation Count   : 1
'''
options = ["DHCP snooping blocked it", "Port security saw a second address and err-disabled the port", "The port is in the wrong VLAN", "Spanning tree is still listening"]
answer = 1
why = "Secure-shutdown with a violation count of 1: the one allowed address was already taken by the sticky entry."
```

```question
prompt = "The original PC is plugged back in. What restores the port?"
exhibit = '''
S1#show port-security interface f0/1
Port Security              : Enabled
Port Status                : Secure-shutdown
Violation Mode             : Shutdown
Maximum MAC Addresses      : 1
Total MAC Addresses        : 1
Sticky MAC Addresses       : 1
Security Violation Count   : 1
'''
options = ["Nothing, it recovers by itself", "Entering shutdown, then no shutdown", "Removing the VLAN", "Clearing the MAC address table"]
answer = 1
why = "An err-disabled port stays down until it is restarted, unless errdisable recovery is configured."
```

```command
prompt = "Allow two addresses on the current secure port."
mode = "S1(config-if)#"
answer = ["switchport port-security maximum 2"]
why = "The default maximum is 1."
```

```command
prompt = "Drop unknown addresses and count them, but keep the port up."
mode = "S1(config-if)#"
answer = ["switchport port-security violation restrict"]
why = "protect also keeps the port up but does not count or log."
```
