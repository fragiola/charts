---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
---

Stacked areas, bars and band axes in the view. A line or an area with a `stack` is drawn from its layer (`SeriesView.stack`, its lower edge in `base`), along its `curve` and over its gaps with `connectGaps`, on SVG and on the canvas painter (`PaintMark.base`). Bars are horizontal when their y axis is the band axis (or by `orientation`), pile by `stack` or the band axis' `barMode`, fill the axis with `stackOffset: "expand"`, and follow the band axis' `bandPadding`, `bandPaddingOuter`, `bandAlign` and `barGap`; `barRects` takes the same options and `BarRect` carries its anchor. A band axis zooms and pans: `viewport.zoom` and `viewport.pan` take band places (band `i` is `i` to `i + 1`, never less than one band shown), `createBandScale` takes the span `shown` and gives `invert`, and the wheel and the drag act on the band axis when the chart has no other x axis. Bars are buffers in the space of their axes, so a zoom or a pan of either axis runs no layout. `viewport.zoom` by a factor zooms a log axis by ratios, and refuses a domain that reaches zero on it.

Changed: `SeriesView.buffers` of a bar series are in band places and values under `SeriesView.transform` (they were pixels under the identity); a band `AxisView.domain` is the span of bands shown; `seriesBuffers` takes any `{ x, y }` columns.
