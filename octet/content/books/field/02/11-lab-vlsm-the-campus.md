+++
title = "Lab: one block, three departments"
summary = "Sales needs 100 addresses, Engineering 50, Admin 20, and you have a single /24. Size each subnet to the department instead of splitting evenly, then address the campus from your own plan."
lab = "field-02-vlsm-the-campus"
links = ["field/02/01-why-number-fluency", "field/02/02-binary-place-values", "field/02/03-hexadecimal"]
+++

Variable-length subnetting is a plan you make before you touch a device. Three departments of very different sizes share one /24, so you work largest first, write the blocks down, and only then address the campus. The mask on the smallest subnet is where this goes wrong most often.

```lab
field-02-vlsm-the-campus
```
