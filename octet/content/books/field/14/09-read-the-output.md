+++
title = "Read the output: troubleshooting"
summary = "Exam-style questions on real command output: find the fault, then name the fix."
links = ["field/14/05-network-layer-problems", "field/14/02-gathering-information"]
+++

Each question below shows what a device printed. Find the line that matters before you read the options.

```question
prompt = "VLAN 10 works and VLAN 20 cannot reach its gateway. What should you do first?"
exhibit = '''
R1#show ip interface brief
Interface              IP-Address      OK? Method Status                Protocol
GigabitEthernet0/0/0   10.0.0.1        YES manual up                    up
GigabitEthernet0/0/1   unassigned      YES unset  up                    up
GigabitEthernet0/0/1.10 192.168.10.1   YES manual up                    up
GigabitEthernet0/0/1.20 192.168.20.1   YES manual administratively down down
'''
options = ["Replace the cable on G0/0/1", "Enable the subinterface G0/0/1.20", "Give G0/0/1 an IP address", "Change the VLAN 10 address"]
answer = 1
why = "`administratively down` means someone configured `shutdown`. The physical interface is up, so the cable is fine."
```

```command
prompt = "Bring the current subinterface up."
mode = "R1(config-subif)#"
answer = ["no shutdown"]
why = "`no shutdown` clears the administratively down state."
```

```question
prompt = "A PC shows the address below. What does it tell you?"
exhibit = '''
PC> ipconfig
   Autoconfiguration IPv4 Address. . : 169.254.1.80
   Subnet Mask . . . . . . . . . . . : 255.255.0.0
   Default Gateway . . . . . . . . . :
'''
options = ["The DHCP server gave it a public address", "It is using DHCP and got no answer", "It has a static address", "Its DNS server is down"]
answer = 1
why = "A 169.254.x.x address is what a host gives itself when DHCP fails. It has no default gateway either."
```

```command
prompt = "On R2, relay DHCP requests from this LAN to the server at 10.0.0.1."
mode = "R2(config-if)#"
answer = ["ip helper-address 10.0.0.1"]
why = "The command goes on the interface that faces the clients."
```
