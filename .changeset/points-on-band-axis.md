---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
---

Lines, areas and scatters are drawn on a band (category) axis: a line chart over month names works.

- A point of a line, an area or a scatter series on a band axis is in the middle of its category's band, where the axis' tick is; its value there is the category's index. The view, the hover, the points at a place (`hover-points`), a point's pixels and every painter (SVG, canvas, WebGL, worker) place it the same way. Bars are unchanged.
- `inferChart` takes a category field as the x of a line, an area or a scatter series (and as a scatter's y), so a line shares its band axis with the bars of the same field; `validateChartSpec` no longer refuses it. A line's or an area's y is still numbers or dates.
- `SeriesSpec.xAxisId` / `yAxisId` name a series' axis (a second value axis is a series naming one), and `ChartSpec.axes` sets what is inferred for any axis by its id.
- New exports: `pointScale(scale)` (a scale's map of a point's value, the middle of the band on a band axis), `pointAxisTransform`, `pointTransform`; `formatAxisValue(axis, value, options)` in `@fragiola/charts/format` (one value of any axis: a category, a date as fine as the instant is, a number).

Changed: a line, area or scatter series on a band axis drew nothing before; it now draws.
