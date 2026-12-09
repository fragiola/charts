---
"@fragiola/charts-react": minor
---

The React parts of v1: the review's seven points, parts for everything the core draws, position
attributes, a root that follows its props, and typed parts.

Breaking:

- `Chart.Axis` no longer takes a function as its child. Its ticks are `Chart.AxisTicks`, inside
  it and beside `Chart.AxisLine`: `<Chart.Axis axisId="x">{tick}</Chart.Axis>` becomes
  `<Chart.Axis axisId="x"><Chart.AxisTicks>{tick}</Chart.AxisTicks></Chart.Axis>`, so one
  `Chart.Axis` holds both the line and the ticks.
- `Chart.Tooltip` places itself: beside the point (`side`, default `"right"`; `align`, default
  `"center"`; `offset`, default 8 pixels), flipped to the other side when it does not fit and
  kept inside the plot. Remove the CSS `translate` that offset or flipped it. Its `state.side`
  and `data-side` are now the side it ended on (`"top" | "right" | "bottom" | "left"`), no longer
  the half of the plot the point is in; its state gains `points`, `scope` and `align`.
- `Chart.Line` carries `fill="none"` as a presentation attribute (any CSS or a `fill` prop
  overrides it): a line needs no `fill: none` of the app's.
- `Chart.Root` follows its props instead of reading them at mount. `data`, `model` and `layout`
  are followed by identity, and `document` by content (a new object is compared once, as JSON; an
  equal one changes nothing): a new one is a new chart (new model and engine; viewport, selection
  and hover reset). `zoomAxisId`, `brushAxisIds`, `dragAction` and `touchAction` are followed
  with a new engine over the same model. Keep the data store and the document out of render, or
  in state. `host`, `initialSize` and `announceData` are read when an engine is created.
- `ChartBrushState` gains `view` (the drawn rectangle and its ranges in pixels); `Chart.Brush`
  now draws a range on a band axis too, and `data-axis-id` on it.
- `Chart.Crosshair`'s state gains `points` and `scope`; `Chart.CrosshairLine` and
  `Chart.CrosshairMarker` have their own states (`ChartCrosshairLineState`,
  `ChartCrosshairMarkerState`) instead of the hover target.
- The parts' props and states, and the part hooks, are generic over the chart's `ChartTypes`
  (default: the open ones, as before).

New parts:

- `Chart.AxisTicks` (`children(tick, axis)`, or the default ticks; `format` for their labels),
  `Chart.AxisTickMark` (`length`) and `Chart.AxisTickLabel` (`offset`, `lines` or children),
  which place a tick's mark and text on any edge and in rtl.
- `ChartAxisTickLabels` in `@fragiola/charts-react/format` (`locale`, `timeZone`, `notation`):
  the default ticks with every value formatted by `Intl`. The main entry still imports no
  format.
- `Chart.BrushHandle` (`edge`, `axisId`, `size`): a slider on one end of the brushed range, by
  pointer and by keyboard.
- `Chart.Empty`: the app's children over the plot while no series has a point.
- `Chart.Crosshair scope="axis"` and `Chart.Tooltip scope="axis"`: every series' point at the
  pointer's x (`"point"`, the default, is the nearest point). `Chart.CrosshairLine` takes
  `axisId` (a line per axis, with the value under it in its state) and `snap`;
  `Chart.CrosshairMarker` takes `point`.
- `Chart.Legend reversed`: the items in reverse document order, as a stack piles.

New attributes and state: `data-series-index` on every series part (series, line, area, bar,
point, selected and focused point, crosshair marker, tooltip, legend item), `data-axis-id` on
ticks, crosshair lines and the brush, `data-curve`, `data-orientation` and `data-stacked` on
series and bars, `data-kind` and `data-stack` on legend items, `data-scope`, `data-align`.

New root props: `chartRef`, `defaultViewport`, `defaultHiddenSeries`, `defaultSelection`,
`defaultBrush` (they seed a model the root creates), and the controlled pairs `brush` /
`onBrushChange` and `focusedPoint` / `onFocusedPointChange`.

New hooks: `useChartRef()` (a handle on the chart from outside the root), `useChartSelector(select,
{ chart, equal })` (any value of the chart, re-rendering only when it changes),
`useChartHoverPoints()`, `useChartBrush()`, `useChartEmpty()`. `typedChart<Types>()` is the
`Chart` namespace with every part bound to the app's series and axis ids: a wrong `seriesId`
does not compile.
