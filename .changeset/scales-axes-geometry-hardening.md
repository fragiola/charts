---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
---

Scales, axes and geometry are right in every combination v1 supports (Issue #34).

- New axis field `reversed` (the document, its JSON Schema, `axis.set`): the axis runs against its usual direction, on every kind and every renderer. An x axis runs along the reading direction, a value y axis bottom-up, and a band y axis now **top-down** (the first category on top, so horizontal bars read in their rows' order; it ran bottom-up); reversed, each runs the other way. Ticks, marks, hover, brush, the arrow keys (mirrored with a reversed x zoom axis, as in a right-to-left page) and `Chart.DataTable`'s default order (descending on a reversed axis) follow.

- A pan on a log axis moves by a ratio: a drag keeps the value under the pointer, and Shift with an arrow pans a tenth of the view's ratio, so the axis stays as far zoomed (the engine runs `viewport.zoom` to the moved domain; `viewport.pan` still moves by a distance in the axis' units).
- `pointsInBrush` tests a point where it is drawn: a stacked series where its layer ends (it was the series' own value), and a point on a band axis at the middle of its band as drawn (`i + (1 - bandPadding) / 2`; it was `i + 0.5`). Keyboard zoom around a focused band and the keyboard's "in view" test use the same middle.
- A band brought into view by the keyboard shows whole, at the edge it came in from (it could stay partly clipped).
- `FocusTarget.inPlot` is false on a plot with no area.
- `cartesianTransform` places a value on a band axis at its band's middle, as the series' points are (it was the identity for a band axis); `createCartesian` takes a `LogScale`.
- `scope="axis"` (`engine.get("hover-points")`) leaves out a series on a continuous axis whose points do not reach the place (it gave its nearest point, however far).
- `downsampleLttb` follows `margin` and `connectGaps`, as `downsampleMinMax` does.
