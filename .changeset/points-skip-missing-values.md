---
"@fragiola/charts-react": patch
---

`Chart.Points` draws no point for a missing value. A `NaN` in a series' values gave an element with a `NaN` coordinate (and a console error for the default circle); the line already broke there, and now the points do too.
