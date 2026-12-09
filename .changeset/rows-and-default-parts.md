---
"@fragiola/charts": minor
"@fragiola/charts-react": minor
---

Simple things are simple: a chart from rows in a few lines of JSX, with the same parts as a composed one.

```tsx
<Chart.Root rows={sales} series={[{ kind: "line", x: "month", y: "revenue" }]} format={format} aspect={2}>
    <Chart.Plot aria-label="Revenue per month">
        <Chart.Gridlines axisId="y" />
        <Chart.Series />
        <Chart.Axis axisId="x" />
        <Chart.Axis axisId="y" />
        <Chart.Crosshair />
    </Chart.Plot>
    <Chart.Tooltip />
</Chart.Root>
```

- `Chart.Root` takes `rows` (objects), `columns` (arrays by field) or a `table` (`createDataTable`) with `series` (a kind and two fields each), and writes the chart's document through `inferChart` and its own data store through `fillChartData`; `axes`, `timeZone` and `extents` are the rest of the spec. The `data` prop (the store of a `document` or a `model`) is now optional and unchanged in meaning. Rows are followed: the same content in another array changes nothing, other values of the same series update the chart in place (the zoom, the hidden series and the selection stay), other series are a new chart. Rows the series cannot read never throw: the chart is empty, the root carries `data-invalid` and `onIssues` gets the issues; no rows yet is an empty chart (`Chart.Empty`).
- The root's size: `aspect`, `width` and `height` props (structural style); a size in pixels is also what a server renders at. With rows, the default `insets` keep room for the default axes (8, 16, 28, 48).
- Parts draw structure when they have no children: `Chart.Series` draws each series by the bare part of its kind, `Chart.Axis` an `AxisLine` and the default `AxisTicks`, `Chart.Legend` a toggle per series with a marker and the series' id, `Chart.Tooltip` the place's value and one item per point (marker, series id, value). No word and no colour is the library's: a series' id is the app's own string, as a category is.
- `format` on `Chart.Root` is what the default axes and tooltip write values with: `chartFormat({ locale, timeZone, notation })` of `@fragiola/charts-react/format` (`Intl`); without it they render no value. `useChartFormat()` reads it; `ChartFormat` is its type.

Changed: `Chart.Axis` with no children rendered an empty group and now draws its line and ticks; `Chart.Series`, `Chart.Legend` and `Chart.Tooltip` no longer require children.
