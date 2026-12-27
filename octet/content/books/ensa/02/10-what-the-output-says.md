+++
title = "Read the output: OSPF"
summary = "Exam-style questions on real command output: find the fault, then name the fix."
links = ["ensa/02/10-verify-and-troubleshoot", "ensa/01/09-dr-and-bdr"]
+++

Each question below shows what a device printed. Find the line that matters before you read the options.

```question
prompt = "How does R1 reach 192.168.3.0/24?"
exhibit = '''
R1#show ip route
C        10.0.12.0/30 is directly connected, GigabitEthernet0/0/1
C        10.0.13.0/30 is directly connected, GigabitEthernet0/0/2
O        10.0.23.0/30 [110/2] via 10.0.12.2, 00:03:24, GigabitEthernet0/0/1
C        192.168.1.0/24 is directly connected, GigabitEthernet0/0/0
O        192.168.3.0/24 [110/2] via 10.0.13.2, 00:03:24, GigabitEthernet0/0/2
'''
options = ["Through 10.0.12.2 on G0/0/1", "Through 10.0.13.2 on G0/0/2", "It is directly connected", "Through the default route"]
answer = 1
why = "The O route names both the next hop and the exit interface."
```

```question
prompt = "On the link through G0/0/1, what is R1?"
exhibit = '''
R1#show ip ospf neighbor
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.0.23.1         1   FULL/BDR        00:00:30    10.0.12.2       GigabitEthernet0/0/1
192.168.3.1       1   FULL/DR         00:00:32    10.0.13.2       GigabitEthernet0/0/2
'''
options = ["The BDR", "The DR", "A DROTHER", "Not an OSPF neighbor"]
answer = 1
why = "The State column shows the role of the neighbor, not yours. The neighbor there is BDR, so on a two-router segment R1 is the DR."
```

```question
prompt = "Which value is the administrative distance in [110/2]?"
exhibit = '''
R1#show ip route
C        10.0.12.0/30 is directly connected, GigabitEthernet0/0/1
C        10.0.13.0/30 is directly connected, GigabitEthernet0/0/2
O        10.0.23.0/30 [110/2] via 10.0.12.2, 00:03:24, GigabitEthernet0/0/1
C        192.168.1.0/24 is directly connected, GigabitEthernet0/0/0
O        192.168.3.0/24 [110/2] via 10.0.13.2, 00:03:24, GigabitEthernet0/0/2
'''
options = ["2", "110", "112", "Neither"]
answer = 1
why = "OSPF has distance 110. The 2 is the OSPF cost."
```

```command
prompt = "Put the 10.0.13.0/30 link into OSPF process 1, area 0."
mode = "R1(config-router)#"
answer = ["network 10.0.13.0 0.0.0.3 area 0"]
why = "The wildcard for a /30 is 0.0.0.3."
```

```command
prompt = "Show the OSPF neighbors and their states."
mode = "R1#"
answer = ["show ip ospf neighbor"]
why = "The first command to run when an OSPF route is missing."
```
