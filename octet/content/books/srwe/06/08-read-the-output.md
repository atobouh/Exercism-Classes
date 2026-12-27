+++
title = "Read the output: EtherChannel"
summary = "Exam-style questions on a bundle that did not form."
links = ["srwe/06/05-verifying-etherchannel", "srwe/06/06-troubleshooting-etherchannel"]
+++

Read the flags before the options.

```question
prompt = "S1 and S2 are both configured with LACP. Why are the ports on S1 standalone?"
exhibit = '''
S1#show etherchannel summary
Group  Port-channel  Protocol    Ports
------+-------------+-----------+-----------------------------------------------
1      Po1(SD)       LACP        Gi0/1(I) Gi0/2(I)
'''
options = ["Both ends are passive", "The cables are crossover cables", "The port-channel is a trunk", "The group numbers differ"]
answer = 0
why = "Passive only answers. With both ends passive nobody starts LACP, so the ports stand alone. Group numbers only matter on one switch."
```

```question
prompt = "What does the s flag on Gi0/2 mean here?"
exhibit = '''
S2#show etherchannel summary
Group  Port-channel  Protocol    Ports
------+-------------+-----------+-----------------------------------------------
1      Po1(SU)       LACP        Gi0/1(P) Gi0/2(s)
'''
options = ["It is a standby link", "It is suspended: it does not match the bundle", "It is shut down", "It is using static mode"]
answer = 1
why = "A suspended member carries no traffic. Compare its VLAN and trunk settings with the other member."
```

```command
prompt = "Put the current ports into channel group 1 using LACP, starting the negotiation."
mode = "S1(config-if-range)#"
answer = ["channel-group 1 mode active"]
why = "active starts LACP. passive waits, and desirable is PAgP."
```

```command
prompt = "Show every port-channel and the state of its members."
mode = "S1#"
answer = ["show etherchannel summary"]
why = "P is bundled, I is standalone, s is suspended."
```
