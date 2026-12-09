---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
---

The rules a root and its parts follow are in the core, so every adapter renders the same chart:
`chartRoot` (the model and the engine a root creates, its controlled values and the changes it
reports, its insets and its first size), `chartSource` (a chart made from rows, moved from the
React package), and the parts' geometry: `axisEdgePosition`, `axisOutward`, `tickLabelPlace`,
`crosshairLine`, `brushView`, `sameBrushView`, `brushSlider`, `brushHandlePlace`, `drawnPoints`,
`selectedPoints`, `tooltipAnchor`, `pointValues` and `layoutStep`. `AxisEdge`, `ChartBrushView`,
`ChartBrushRange` and `ChartPointDatum` are now core types (still exported by
`@fragiola/charts-react`, which re-exports the core). The React parts use them; their behaviour
is unchanged.
