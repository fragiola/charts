---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
---

Structured navigation: the focus has three levels (the chart, a series, a point), every move is a model command and a key, and each is announced as a record.

- The focus is model state: `model.get("focus")` gives `ChartFocus` (`{ level: "chart" }`, `{ level: "series", seriesId }` or `{ level: "point", seriesId, index }`), `is("series-focused", { seriesId })` asks for one series. The document keeps it (`focusedSeriesId`, `focusReturn` beside `focusedPoint`; still version 1).
- Commands: `focus.next`, `focus.previous`, `focus.first`, `focus.last` (`{ scope: "view" | "all" }`), `focus.page` (`{ to: "next" | "previous" }`), `focus.across` (`{ to }`), `focus.in`, `focus.out`, and `series.focus` beside `point.focus`. Hidden series and points with no value are skipped, points are walked in x order whatever their stored order (bars in the order of their categories, whatever their values; a scatter's points with no x are skipped), `first` and `last` stay in a zoomed band axis too, and a point outside a zoomed view is brought into it in the same commit (a log axis keeps its zoom ratio). A move that cannot move is `refused` with its reason (`can`, `check`). They are in the published schemas and in `get("commands")`.
- `createChartModel` takes `data` (the store the moves walk; `extentOf` then defaults to its extents) and `navigation: { wrap, remember }`, both off by default. `get("axis-extent-by", { axisId })` gives an axis' whole extent.
- The keymap (`engine.get("keymap")`) follows the APG conventions: arrows (mirrored in a right-to-left chart), Home and End in the view, Ctrl+Home and Ctrl+End in the whole series, Page Up and Page Down, Enter and Space to drill in then select, Escape to go up one level, `?` to announce the keys. Each entry carries its command; the engine's `keymap` option (and `Chart.Root`'s `keymap` prop) remaps them. Tab is never bound.
- Announcement records: `series` (the series' summary: its place, its points, its x and y extents), `keymap`, and `focus` with `from` (the level left). `clear` with `what: "focus"` says the focus is back on the chart.
- React: `Chart.Root` takes `navigation`, `keymap`, `onFocusChange` and `announce` (a formatter: the root then renders the live region itself). `Chart.FocusIndicator` frames the series at the series level and rings the point at the point level (`data-level`). `Chart.Plot` has `data-focus-level`. `Chart.LegendItem` has `data-focused`. `Chart.BrushHandle` takes `valueText` (its `aria-valuetext`). `engine.get("focused-series")` gives the series' box.

Changed:

- From the chart, an arrow now enters the series level; Enter (or Space) opens the series' points. It focused a point at once.
- `KeyAction` names: `next`, `previous`, `across-next`, `across-previous`, `first`, `last`, `start`, `end`, `out`, `help` replace `next-point`, `previous-point`, `next-series`, `previous-series`, `first-point`, `last-point`, `clear`. An app's words for the actions follow.
- `KeymapEntry` gained `ctrl` and `command`; `keyBinding(keymap, press)` replaces `actionFor(keymap, key, shift)`; the engine's `key` action takes `ctrl`.
- Space adds the focused point to the selection; Shift+Enter and Shift+Space are no longer bound.
- Escape clears the brush, then goes up one level at a time (point, series, chart); it left the points at once.
- Navigation keys need the model to know the data: pass `data` to `createChartModel` (the React root does). Without it the moves are refused.
- `point.blur` and a removed or hidden focused series leave the focus on the chart; a focused point dropped from a streamed series' head (`points.shift`) leaves it on its series; a focused point outside the view pans the axis in the command's own commit (it was a second commit from the engine).
- `Chart.FocusIndicator`'s state is a union by `level`, and it renders a `rect` at the series level.
- A brush handle's `aria-valuemin` and `aria-valuemax` are the axis' whole extent (they were the shown range, so `aria-valuenow` could fall outside them).
- `Chart.Legend` has `role="group"` unless you pass another.
