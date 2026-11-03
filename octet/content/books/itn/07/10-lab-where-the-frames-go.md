+++
title = "Lab: where the frames go"
summary = "One switch, three PCs, and an empty MAC address table. Watch the table fill as traffic flows, and see what the switch does before it has learned."
lab = "itn-07-where-the-frames-go"
links = ["itn/07/01-ethernet-today", "itn/07/02-the-ethernet-frame", "itn/07/03-mac-addresses"]
+++

A switch starts knowing nothing. Console in before anyone speaks, look at an empty MAC address table, then ping between three PCs and run the command again after each one. You are watching the table fill in, two addresses at a time, and watching the switch stop flooding as soon as it knows where something lives.

```lab
itn-07-where-the-frames-go
```
