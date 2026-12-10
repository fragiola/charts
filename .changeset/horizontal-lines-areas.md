---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
"@fragiola/charts-vue": minor
"@fragiola/charts-angular": minor
"@fragiola/charts-svelte": minor
---

Horizontal lines and areas: a line or an area series with `orientation: "horizontal"` (explicit only, never inferred; in a document, `series.add`/`series.set`, or a row spec's new `SeriesSpec.orientation`) runs along y and measures on x, a vertical profile or a horizontal area. Its data is sorted along y: `data.set(id, values, { sorted: "y" })` validates an ascending y (refused otherwise, on `set`, `append` and `update`), takes x in any order with a missing x as a gap, and marks the series `StoredSeries.sortedY`. The view samples it along y and projects it in place; an area closes on points at the x axis' zero (`SeriesView.base`), a ranged one (`fields.base`) on its base. Its curve follows y (`TraceOptions.along: "y"`); the hover finds the point nearest the pointer's y; the arrows walk it along y (Up on a value axis); the data table joins it on y; its series carries `data-orientation="horizontal"`. Canvas and the worker draw it; WebGL lists it in `get("unsupported")` with the new reason `"orientation"`. A horizontal line or area in a stack is refused. The keyboard now walks a horizontal rule on a value y axis upwards (Up is next), as its points ascend.
