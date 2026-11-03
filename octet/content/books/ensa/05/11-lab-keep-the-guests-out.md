+++
title = "Lab: keep the guests out"
summary = "Guest wi-fi can reach the payroll server, and it should not. Write a standard access list, put it in the right place and the right direction, and keep staff working."
lab = "ensa-05-keep-the-guests-out"
links = ["ensa/05/01-the-policy", "ensa/05/02-numbered-standard-acls", "ensa/05/03-named-standard-acls"]
+++

Guest wi-fi can reach the payroll server. A standard access list is the right tool, and placing it is most of the work: it matches only on source, so it belongs near the destination and in the outbound direction. The last task checks that you have not locked the staff out along with the guests.

```lab
ensa-05-keep-the-guests-out
```
