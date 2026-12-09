---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
---

The engine, production-shaped: charts synced by value, gestures complete on pointer and touch, robust sizing and server rendering.

**Synced charts, with no shared layout.** `engine.get("hover-values")` is the pointer's value on every axis, and `engine.run("hover-at-value", { values: { [axisId]: value } })` hovers that place on another chart, whatever its size, insets and zoom (a dimension with no value is taken at the plot's middle; a place outside the plot clears the hover; an axis the chart does not have is answered `not_found`). A shared crosshair is then `subscribe` on one engine and `run` on the others, and a shared zoom is the same on the models (`viewport.zoom` with the committed domain, `transient` as it came). The library owns no group object.

**Brush on two axes, and what a drag does.** The engine (and `Chart.Root`) takes `brushAxisIds`: one axis, or an x and a y axis for a rectangle, and `dragAction: "brush"` makes a plain drag brush (Shift then pans). The brush only marks the region: `viewport.fit` with `to: "brush"` zooms to it, and `pointsInBrush(state, data)` returns the points it holds for `selection.set`. A brush stays inside the plot when the pointer leaves it.

**Touch.** Every pointer the chart follows is captured, both fingers of a pinch included; a second finger ends a pan with its commit before the two zoom; a third finger changes nothing; a press the browser cancels is not a tap; a tap's hover stays when the finger lifts. `touchAction` (`"none"` by default, `"pan-y"`, `"pan-x"`) leaves the page's scroll in one direction to the browser.

**Sizing and server rendering.** `Chart.Root` takes `initialSize`: the size the chart is computed for before its element is measured, so `react-dom/server` renders the chart's structure (axes, ticks, paths) with no DOM and the client hydrates it without a mismatch, then takes its measured size. The insets and the direction are applied when the chart is created, not in an effect. A container with no size (hidden, collapsed, smaller than its insets) has a plot with no area, no hover and nothing drawn wrong.

**The crosshair on a canvas.** `createCrosshairPainter` (`@fragiola/charts/canvas`) and `ChartCrosshairCanvas` (`@fragiola/charts-react/canvas`) draw the hover's lines and ring on a canvas of their own, straight from the engine: no React render and no DOM change per pointer move. The look is `--charts-crosshair-color`, `-width`, `-dash`, `-marker-size`, `-marker-color`, `-marker-width` and `-marker-fill` on the canvas element, or a paint function.

Fixed: a line that runs over its gaps (`connectGaps`) now enters the plot from the last real point outside it, and a `"monotone"` curve keeps two points past each edge, so its shape no longer changes as a point leaves the plot (`visibleRange` takes a margin and the gaps' column; `DownsampleOptions` gains `margin` and `connectGaps`). A keyboard zoom on an axis that follows its data's end zooms around that end, and a drag towards newer data while a stream grows keeps the axis following.

Changed: a pointer that leaves the plot after a touch no longer clears the hover (a mouse still does); a `pointercancel` on a press that had not moved selects nothing.
