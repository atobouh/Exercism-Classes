+++
title = "Lab: only what the rule allows"
summary = "A standard list is too blunt here: block the contractors' pings at the server without cutting off anything else they are entitled to. That needs an extended list."
lab = "ensa-05-only-what-the-rule-allows"
links = ["ensa/05/01-the-policy", "ensa/05/02-numbered-standard-acls", "ensa/05/03-named-standard-acls"]
+++

Here a standard list would be too blunt: the contractors must stop probing one server while keeping everything else they are entitled to. That needs a list that can see the destination and the protocol, applied inbound where the traffic enters. Two of the four tasks exist to prove you broke nothing else.

```lab
ensa-05-only-what-the-rule-allows
```
