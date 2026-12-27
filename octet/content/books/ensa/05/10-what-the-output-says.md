+++
title = "Read the output: access lists"
summary = "Exam-style questions on real command output: find the fault, then name the fix."
links = ["ensa/05/10-troubleshooting-acls", "ensa/05/09-verifying-acls"]
+++

Each question below shows what a device printed. Find the line that matters before you read the options.

```question
prompt = "Guests in 192.168.20.0/24 can still reach the server network on G0/0/2. Why?"
exhibit = '''
R1#show access-lists
Standard IP access list 10
    10 permit any
    20 deny 192.168.20.0, wildcard bits 0.0.0.255
R1#show ip interface g0/0/2
GigabitEthernet0/0/2 is up, line protocol is up
  Internet address is 192.168.30.1/24
  Outgoing access list is 10
  Inbound  access list is not set
'''
options = ["The list is applied in the wrong direction", "The permit any line matches first, so the deny is never reached", "The wildcard mask is wrong", "A standard list cannot match a subnet"]
answer = 1
why = "An access list stops at the first match. `permit any` at sequence 10 matches everything, including the guests."
```

```question
prompt = "Which traffic does the list filter on G0/0/2?"
exhibit = '''
R1#show access-lists
Standard IP access list 10
    10 permit any
    20 deny 192.168.20.0, wildcard bits 0.0.0.255
R1#show ip interface g0/0/2
GigabitEthernet0/0/2 is up, line protocol is up
  Internet address is 192.168.30.1/24
  Outgoing access list is 10
  Inbound  access list is not set
'''
options = ["Packets entering the router on G0/0/2", "Packets leaving the router on G0/0/2", "Both directions", "Only packets sent by the router"]
answer = 1
why = "The output says outgoing access list is 10."
```

```command
prompt = "Apply access list 10 outbound on the current interface."
mode = "R1(config-if)#"
answer = ["ip access-group 10 out"]
why = "`ip access-group` puts a list on an interface; `access-class` is for vty lines."
```
