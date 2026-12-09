---
"@fragiola/charts": minor
---

What the React parts of v1 need from the core:

- `engine.get("hover-points")`: every visible series' point at the hover's place on its category
  or x axis (the data of a tooltip that lists all the series at one x), and the pure
  `hoverPoints(view, data, hover)` behind it.
- `placeTooltip({ anchor, size, bounds, side, align, offset })`: a tooltip's corner beside its
  anchor, flipped to the opposite side when it does not fit and kept inside the bounds.
- `engine.adapter.attachBrushHandle(element, { axisId, edge })`: an element that drags, or moves
  by the arrow keys, Home and End, one end of the brush's range on an axis through `brush.set`;
  its presses and keys do not reach the plot. A handle's drag counts as `engine.is("brushing")`.
- `axisPixel(axis, value)`: the pixel of a value on any axis, a band axis' band place included
  (what a brush range or a crosshair on a band axis is drawn at).
- `stackNameOf(series, axes)` is exported: the stack a series piles in (its own `stack`, or the
  unnamed pile of a `barMode: "stacked"` band axis), which a legend item reads.
