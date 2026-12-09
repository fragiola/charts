# @fragiola/charts

The framework-free core of [Fragiola Charts](https://fragiola.com/charts): headless, accessible
charts for large data. It computes scales (linear, time, band, log, sequential), ticks, downsampled
series, geometry, hit-testing and keyboard targets, and holds the interaction state (viewport,
brush, selection, focus, hidden series) in a typed model with a command bus: an immutable JSON
document, `run`, `can`, `check`, `get`, `is`. Series values stay outside the model, in typed arrays
(`createChartData`): a million points per series. It never decides how a mark looks, ships no CSS
and no text, and has no runtime dependency.

The painters are opt-in entries the main entry never imports: `@fragiola/charts/canvas`,
`@fragiola/charts/webgl` and `@fragiola/charts/worker` (the canvas painter in a worker).

```sh
pnpm add @fragiola/charts
```

## A chart from rows

A chart is a JSON document (axes and series) and a data store. From an array of objects, the core
writes both: a string field is a band axis, a `Date` a time axis, a number a linear one.

```ts
import {
    createChartData,
    createChartModel,
    createDataTable,
    fillChartData,
    inferChart,
} from "@fragiola/charts";

const sales = [
    { month: "Jan", revenue: 42 },
    { month: "Feb", revenue: 48 },
    { month: "Mar", revenue: 45 },
];
const spec = { series: [{ kind: "line", x: "month", y: "revenue" }] } as const;

const table = createDataTable(sales);
const document = inferChart(spec, table); // axes "x" (band) and "y" (linear), one line series
const data = createChartData();
fillChartData(data, spec, table);

const model = createChartModel(document);
model.run("series.hide", { seriesId: "revenue" });
```

`createChartEngine({ model, data })` then measures a plot and computes the view a renderer draws:
scales, ticks, each series' geometry, the point under a pointer.

A React app installs [`@fragiola/charts-react`](https://www.npmjs.com/package/@fragiola/charts-react)
instead: it re-exports this package whole.

Documentation: **<https://fragiola.com/charts>**. ESM only.

MIT licence.
