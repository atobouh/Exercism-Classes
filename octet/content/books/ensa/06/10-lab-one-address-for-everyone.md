+++
title = "Lab: one address for everyone"
summary = "A whole office behind a single public address. The provider has never heard of your private network, so nothing comes back until the router starts translating."
lab = "ensa-06-one-address-for-everyone"
links = ["ensa/06/01-why-nat", "ensa/06/02-nat-terminology", "ensa/06/03-types-of-nat"]
+++

The default route is right, the link is up, and the ping still fails — because the provider has no route back to a private network and never will. Mark the inside and the outside, overload the whole office onto one public address, and then look at the translation table with two PCs running at once.

```lab
ensa-06-one-address-for-everyone
```
