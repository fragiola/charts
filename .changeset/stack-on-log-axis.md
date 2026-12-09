---
"@fragiola/charts": patch
"@fragiola/charts-react": patch
---

A series with a `stack` on a log axis is now a validation issue (`/series/<i>/stack`): a stack's first layer starts at zero, which a log scale cannot place.
