+++
title = "Read the output: VLAN ports"
summary = "Exam-style questions on real command output: find the fault, then name the fix."
links = ["srwe/03/05-troubleshooting-vlans", "srwe/03/03-vlan-trunks"]
+++

Each question below shows what a device printed. Find the line that matters before you read the options.

```question
prompt = "Gi0/1 connects to a router that routes between VLANs 10 and 20. What is wrong?"
exhibit = '''
S1#show interfaces status
Port      Name               Status       Vlan       Duplex  Speed
Fa0/5                        connected    10         a-full  a-100
Fa0/6                        connected    20         a-full  a-100
Gi0/1                        connected    1          a-full  a-1000
Gi0/2                        notconnect   1            auto   auto
'''
options = ["Fa0/5 and Fa0/6 should be in VLAN 1", "Gi0/1 is an access port in VLAN 1 instead of a trunk", "Gi0/2 must be connected", "The duplex is wrong"]
answer = 1
why = "A trunk shows `trunk` in the Vlan column. A number there means an access port, which carries one VLAN only."
```

```command
prompt = "Make the current port a trunk."
mode = "S1(config-if)#"
answer = ["switchport mode trunk"]
why = "Then check with `show interfaces trunk`."
```

```command
prompt = "Put the current access port in VLAN 20."
mode = "S1(config-if)#"
answer = ["switchport access vlan 20"]
why = "The VLAN is created if it does not exist."
```

```command
prompt = "List the trunk ports and the VLANs they carry."
mode = "S1#"
answer = ["show interfaces trunk"]
why = "`show vlan brief` leaves trunks out, so use this one for them."
```
