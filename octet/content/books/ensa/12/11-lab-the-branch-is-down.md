+++
title = "Lab: the branch is down"
summary = "The branch office cannot reach the head office server. Two separate faults are in the way, one routing and one filtering. Find them in order and prove each fix."
lab = "ensa-12-the-branch-is-down"
links = ["ensa/12/01-when-it-breaks", "ensa/12/02-network-documentation", "ensa/12/03-baselines"]
+++

Two faults, in two different places, between the branch and the head office server. The adjacency is healthy, which rules out a layer of the problem immediately. One router is not advertising a network it owns, and one is quietly dropping what finally arrives. Fix them in order and confirm each one before moving on.

```lab
ensa-12-the-branch-is-down
```
