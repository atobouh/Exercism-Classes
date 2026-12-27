+++
title = "Read the output: inter-VLAN routing"
summary = "Exam-style questions on real command output: find the fault, then name the fix."
links = ["srwe/04/07-troubleshooting-inter-vlan-routing", "srwe/03/05-troubleshooting-vlans"]
+++

Each question below shows what a device printed. Find the line that matters before you read the options.

```question
prompt = "Hosts in VLAN 20 cannot reach their gateway, 192.168.20.1. R1 G0/0/1 connects to S1 Gi0/1. What is the fault?"
exhibit = '''
S1#show vlan brief
VLAN Name                             Status    Ports
---- -------------------------------- --------- -------------------------------
1    default                          active    Fa0/1, Fa0/2, Fa0/3, Fa0/4
                                                Fa0/7, Fa0/8, Gi0/2
10   SALES                            active    Fa0/5
20   ENG                              active    Fa0/6
S1#show interfaces trunk
Port        Mode             Encapsulation  Status        Native vlan
Gi0/1       on               802.1q         trunking      1
Port        Vlans allowed and active in management domain
Gi0/1       1,10,20

R1#show running-config
!
interface GigabitEthernet0/0/1.10
 encapsulation dot1Q 10
 ip address 192.168.10.1 255.255.255.0
!
interface GigabitEthernet0/0/1.20
 encapsulation dot1Q 30
 ip address 192.168.20.1 255.255.255.0
'''
options = ["The trunk does not allow VLAN 20", "Subinterface .20 tags frames with VLAN 30, but the switch uses VLAN 20", "Fa0/6 is in the wrong VLAN", "The native VLAN is wrong"]
answer = 1
why = "The switch carries VLAN 20 on the trunk, but the router only accepts tag 30 on that subinterface. The subinterface number does not set the tag; `encapsulation dot1Q` does."
```

```command
prompt = "R1 subinterface .20 uses `encapsulation dot1Q 30`. Set it to VLAN 20."
mode = "R1(config-subif)#"
answer = ["encapsulation dot1q 20"]
why = "The tag must match the switch VLAN. Re-enter the IP address afterwards if IOS removes it."
```

```question
prompt = "According to the output, which port is an access port in VLAN 10?"
exhibit = '''
S1#show vlan brief
VLAN Name                             Status    Ports
---- -------------------------------- --------- -------------------------------
1    default                          active    Fa0/1, Fa0/2, Fa0/3, Fa0/4
                                                Fa0/7, Fa0/8, Gi0/2
10   SALES                            active    Fa0/5
20   ENG                              active    Fa0/6
S1#show interfaces trunk
Port        Mode             Encapsulation  Status        Native vlan
Gi0/1       on               802.1q         trunking      1
Port        Vlans allowed and active in management domain
Gi0/1       1,10,20
'''
options = ["Fa0/6", "Gi0/1", "Fa0/5", "Gi0/2"]
answer = 2
why = "`show vlan brief` lists access ports under their VLAN. Trunk ports such as Gi0/1 do not appear."
```
