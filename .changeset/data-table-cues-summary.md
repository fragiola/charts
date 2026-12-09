---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
---

The data table joins every series, sorts and holds any number of rows; a series has a cue that is not its colour; the chart's summary is data.

- `Chart.DataTable` shows several series in one table, joined on x: a row per x, a column per series, a row per point when two share an x, an empty cell where a series has none (`data-empty`). `seriesIds` picks them (default: every series of the document). Bars are joined by their place.
- Sorting: `Chart.DataTableHeader` is a column header (`aria-sort`, `data-sorted`), `Chart.DataTableSort` its button. `sort`, `defaultSort` and `onSortChange` (`ChartTableSort { seriesId?, direction }`) control it; points with no value come last in both directions.
- Any size: only the rows in view are rendered, `aria-rowcount` and `aria-rowindex` give the real ones, and past the height a browser can lay out the scroll is mapped onto the rows, so the last of a million is reachable.
- `caption` (yours) renders a `caption` and names the scroller, a `region`; the scroller is a tab stop. `header` takes your header cells (`null` for none). With no children the cells show the root's `format`.
- Core, for another adapter: `joinSeries`, `orderRows`, `windowRows`, `storedColumn` (`SeriesJoin`, `RowOrder`, `RowWindow`, `TableColumn`, `SortDirection`).
- The summary as data: `engine.get("summary")` and `useChartSummary()` give `ChartSummary` (each series' kind, points and extents, how many are shown, each axis' scale and extent; `chartSummary(state, data)`). You write the sentence and point `aria-describedby` at it.
- A dash per series on canvas: `--charts-series-<id|n>-dash` (and `--charts-dash`), a list of lengths as in `stroke-dasharray`. The 2D and worker painters draw it; WebGL lines do not, and say so: `painter.get("unsupported")` lists such a series with `reason: "dash"` and `drawn: true` (`WebglUnsupported.reason` is now `"point-size" | "dash"`).
- Five point shapes on every painter (`--charts-point-shape`, `--charts-series-<id|n>-point-shape`): `square`, `circle`, `diamond`, `triangle`, `cross`. `Chart.Point` and `Chart.Points` take `shape` on SVG (`data-shape`). Core: `POINT_SHAPES`, `PointShape`, `pointShapeOf`, `pointShapePath`, `tracePointShape`, `pointShapeCovers`; `/canvas`: `shapeMask`, `parseDash`.

Changed:

- `Chart.DataTable`'s `seriesId` is `seriesIds`; its children take a `ChartDataTableRow` (`{ row, x, cells }`, a `ChartDataTableCell` per series) in place of `ChartDataRow`; a row carries `data-row` (its place in the table) where it carried `data-index`.
- Inside a root with no `header`, the table renders sortable headers labelled with the app's own strings: each series' id, and for the x column the x field of a chart made from rows (`SeriesSpec.x`), else the x axis' id; pass `header` for your words, or `header={null}`.
- The table's scroller has `tabIndex={0}`.
- `SeriesTokens` has `dash`; `SeriesTokens.pointShape` is a `PointShape`.
