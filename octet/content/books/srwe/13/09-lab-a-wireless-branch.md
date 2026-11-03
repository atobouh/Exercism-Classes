+++
title = "Lab: a wireless branch"
summary = "An access point, a laptop and a phone. Broadcast a protected SSID, join both clients to it, and let them pick up addresses from the router."
lab = "srwe-13-a-wireless-branch"
links = ["srwe/13/01-two-ways-to-build-a-wlan", "srwe/13/02-setting-up-a-wireless-router", "srwe/13/03-mesh-nat-and-qos-at-home"]
+++

An access point is a bridge with a radio on one side and an Ethernet port on the other, and this lab treats it that way. Cable it to the switch, broadcast a protected SSID, join a laptop and a phone, and let both pick up addresses from the router's pool. A client matches on the SSID *and* the key, and a mismatch simply never associates.

```lab
srwe-13-a-wireless-branch
```
