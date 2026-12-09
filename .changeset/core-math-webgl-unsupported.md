---
"@fragiola/charts": minor
---

The WebGL painter never draws a series wrong. A series it has no program for (bars, a curve other than `"linear"`, `connectGaps`) is left out, an area is drawn as its line without the fill, and `painter.get("unsupported")` lists each one (`WebglUnsupported`: the series, the reason, and whether anything was drawn).
