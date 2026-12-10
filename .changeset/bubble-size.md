---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
"@fragiola/charts-vue": minor
"@fragiola/charts-angular": minor
"@fragiola/charts-svelte": minor
---

Bubbles: a scatter whose data has `fields.size` (rows: `SeriesSpec.size`) draws each point with an area proportional to its size, on one square-root scale over `[0, max |size|]` shared by every sized series of the chart (hidden ones counted, so hiding a series never rescales the others), mapped to the series' new `sizeRange` option (`[min, max]` radius in CSS pixels, default `[2, 24]`; document, `series.add`, `series.set`, `SeriesSpec`). A size of 0, below 0 or missing draws no point and is passed over by the keyboard. `SeriesView` gains `sizeRange` and a lazy `radii` (its circle run's `r` column); `ChartPointDatum`, `HoverTarget` and `FocusTarget` carry `r` (and the datum its `size`); `pointValues` lists the `size` field; `tooltipAnchor` and `placeTooltip` open a point's tooltip past its radius. New core exports `SIZE_FIELD`, `DEFAULT_SIZE_RANGE`, `sizeColumnOf`, `sizeMaxOf` and `sizeRadius`. The hover picks a bubble within `max(24, r)` of its centre. The canvas painter draws a radius per point (no raster or progressive path for sized series); WebGL and the worker list a sized scatter in `get("unsupported")` with reason `"size"`. `Chart.Point` takes its default radius from the datum, and `Chart.FocusIndicator` from the focused bubble.
