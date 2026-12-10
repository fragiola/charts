---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
"@fragiola/charts-vue": minor
"@fragiola/charts-angular": minor
"@fragiola/charts-svelte": minor
---

Parts and typing polish. The default legend's and tooltip's inner elements are parts of their own in React, Vue, Angular and Svelte, each with `render` (Vue `as` and `#render`; Angular a directive on the app's element; Svelte the `render` snippet), `className` / `class` and `style`: `Chart.LegendMarker` and `Chart.LegendLabel` (inside `Chart.LegendItem`, reading its `ChartLegendItemState`), `Chart.TooltipTitle` (inside `Chart.Tooltip`), `Chart.TooltipItem` (`point`, state `ChartTooltipItemState`: `point`, `seriesIndex`, `kind`, `target`, `values`, `tooltip`), `Chart.TooltipMarker`, `Chart.TooltipLabel` and `Chart.TooltipValue` (`field?: PointValueField`, `"base" | "size" | "value"`; state `ChartTooltipValueState`; nothing for a field the point lacks). A label writes the series' id, a title and a value the root's `format`, unless the app gives children. The children-less `Chart.Legend` and `Chart.Tooltip` render the same markup as before (built from these parts in React, Vue and Svelte; Angular keeps its template, with the same markup); `typedChart` lists the new parts.

Typed rows: `SeriesSpec<F>` and `ChartSpec<F>` type `x`, `y`, `base` and `size` as the rows' fields (`F` defaults to `string`, so existing code compiles); `FieldOf<Row>`, `RowWithFields<Row, F>` and `defineSeries<Row>()(series)`, which checks a list of series against the rows' type and keeps its literal fields. React's `Chart.Root` (and `typedChart`'s `Root`) is generic over its rows: with literal series fields, a field no row has fails to compile on `rows`; series typed with any `string` check nothing, as before.

`SeriesJson.id` and `AxisJson.id` (`JsonIdField<Id>`) are required by the types when the registry names the ids as a literal union, and stay optional when they are any `string`. The JSON Schemas and what a document loads are unchanged. `PointFieldValue.field` is typed `PointValueField`.
