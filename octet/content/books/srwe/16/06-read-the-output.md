+++
title = "Read the output: static routes"
summary = "Exam-style questions on real command output: find the fault, then name the fix."
links = ["srwe/16/02-what-breaks-static-routes", "srwe/14/05-reading-the-routing-table"]
+++

Each question below shows what a device printed. Find the line that matters before you read the options.

```question
prompt = "R1 cannot reach 192.168.3.10. The neighbor router on G0/0/1 is 10.0.0.2. What is wrong?"
exhibit = '''
R1#show ip route
Gateway of last resort is not set

C        10.0.0.0/30 is directly connected, GigabitEthernet0/0/1
L        10.0.0.1/32 is directly connected, GigabitEthernet0/0/1
C        192.168.1.0/24 is directly connected, GigabitEthernet0/0/0
L        192.168.1.1/32 is directly connected, GigabitEthernet0/0/0
S        192.168.3.0/24 [1/0] via 10.0.0.6
'''
options = ["The static route has the wrong mask", "The next hop 10.0.0.6 is not on the connected link", "The administrative distance is too high", "G0/0/1 is down"]
answer = 1
why = "The link is 10.0.0.0/30, so it holds only 10.0.0.1 and 10.0.0.2. A next hop of 10.0.0.6 is outside it."
```

```command
prompt = "Add the correct route on R1: network 192.168.3.0/24 through 10.0.0.2."
mode = "R1(config)#"
answer = ["ip route 192.168.3.0 255.255.255.0 10.0.0.2"]
why = "Remove the wrong route with the `no` form of the same command as well."
```

```question
prompt = "What do the two numbers in [1/0] mean on the static route?"
exhibit = '''
R1#show ip route
Gateway of last resort is not set

C        10.0.0.0/30 is directly connected, GigabitEthernet0/0/1
L        10.0.0.1/32 is directly connected, GigabitEthernet0/0/1
C        192.168.1.0/24 is directly connected, GigabitEthernet0/0/0
L        192.168.1.1/32 is directly connected, GigabitEthernet0/0/0
S        192.168.3.0/24 [1/0] via 10.0.0.6
'''
options = ["Metric 1, administrative distance 0", "Administrative distance 1, metric 0", "Process ID 1, area 0", "One hop, zero cost"]
answer = 1
why = "The bracket is always [administrative distance/metric]. A static route has distance 1."
```
