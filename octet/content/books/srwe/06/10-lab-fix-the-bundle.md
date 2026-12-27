+++
title = "Lab: the bundle that never formed"
summary = "Two faults keep an EtherChannel down."
lab = "srwe-06-fix-the-bundle"
links = ["srwe/06/05-verifying-etherchannel", "srwe/06/06-troubleshooting-etherchannel"]
+++

The configuration looks plausible and the bundle has never come up. Start from the flags in `show etherchannel summary`: they separate a negotiation fault from a settings fault.

```lab
srwe-06-fix-the-bundle
```
