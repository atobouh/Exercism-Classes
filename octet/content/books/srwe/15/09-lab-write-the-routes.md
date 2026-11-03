+++
title = "Lab: write the routes"
summary = "Three routers in a line and two offices at the ends. The middle router knows everything; the two stub routers know nothing. One default route each."
lab = "srwe-15-write-the-routes"
links = ["srwe/15/01-when-to-write-routes-by-hand", "srwe/15/02-static-route-syntax", "srwe/15/03-next-hop-static-routes"]
+++

Three routers in a line, an office at each end, and the router in the middle already knows the way to both. The two on the ends have exactly one exit each, so they need no detail at all: one default route apiece, and four networks talk to each other.

```lab
srwe-15-write-the-routes
```
