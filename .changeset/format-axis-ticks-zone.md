---
"@fragiola/charts": patch
"@fragiola/charts-react": patch
---

`formatAxisTicks(axis)` writes a time axis' labels on the axis' own wall clock (its `timeZone`, else the chart's) when no `timeZone` is given, so the labels are of the ticks' own midnights and hours; a `timeZone` option still says otherwise.
