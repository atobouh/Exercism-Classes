+++
title = "Lab: reach the server from outside"
summary = "PAT lets the office out but nothing in. The web server needs a public address of its own, mapped one-to-one, so people outside can start the conversation."
lab = "ensa-06-reach-the-server-from-outside"
links = ["ensa/06/01-why-nat", "ensa/06/02-nat-terminology", "ensa/06/03-types-of-nat"]
+++

PAT lets the office out and nothing in, which is fine until you have to publish a server. A one-to-one static mapping gives it a public address of its own and works in both directions, so a stranger outside can start the conversation. The translation table shows the difference at a glance: no port numbers.

```lab
ensa-06-reach-the-server-from-outside
```
