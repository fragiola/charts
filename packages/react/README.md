# @fragiola/charts-react

The React adapter of [Fragiola Charts](https://fragiola.com/charts): composable, headless
primitives (`Chart.Root`, `Plot`, `Series`, `Line`, `Area`, `Bars`, `Points`, `Axis`, `AxisTicks`,
`Gridlines`, `Tooltip`, `Crosshair`, `Brush`, `BrushHandle`, `Legend`, `Empty`, `FocusIndicator`,
`LiveRegion`, `DataTable`, `DataTableHeader`, `DataTableSort`, ...) and hooks (`useChart`, `useChartRef`, `useChartSelector`,
`useChartSeries`, `useChartAxis`, `useChartHover`, `useChartLegendItem`, `useChartSummary`, ...) over `@fragiola/charts`, which it re-exports whole. The parts render
SVG; `ChartCanvas`, `ChartWebgl` and `ChartWorkerCanvas` draw the same view on a canvas, from the
opt-in entries `/canvas`, `/webgl` and `/worker`. It ships no CSS, no text and no accessible names
of its own: every mark is yours to style, through `className`, `style`, `render` and `data-*`.

```sh
pnpm add @fragiola/charts-react react react-dom
```

## A chart in a few lines

Give the root an array of objects and one entry per series. The scales, the axes (`"x"` and
`"y"`), the domains and the ticks are inferred, and a part with no children draws its default
structure:

```tsx
import { Chart } from "@fragiola/charts-react";
import { chartFormat } from "@fragiola/charts-react/format";

const sales = [
    { month: "Jan", revenue: 42 },
    { month: "Feb", revenue: 48 },
    { month: "Mar", revenue: 45 },
];
const series = [{ kind: "line", x: "month", y: "revenue" }] as const;
const format = chartFormat({ locale: "en" });

export function Revenue() {
    return (
        <Chart.Root rows={sales} series={series} format={format} aspect={2}>
            <Chart.Plot aria-label="Revenue per month" aria-roledescription="line chart">
                <Chart.Gridlines axisId="y" />
                <Chart.Series />
                <Chart.Axis axisId="x" />
                <Chart.Axis axisId="y" />
                <Chart.Crosshair />
                <Chart.FocusIndicator r={6} />
            </Chart.Plot>
            <Chart.Tooltip />
        </Chart.Root>
    );
}
```

The chart fills its container's width; `aspect`, or `width` and `height`, give it its size (a
size in pixels is also what a server renders; a server-rendered chart also names its `locale`
and, with dates, its `timeZone`, since the server's are not the browser's). The elements carry `data-charts-part` and no
colour: style them with your CSS. Bars, areas, scatters, stacks and a second value axis are the
same few lines with another `series`.

Nothing here is a different component from the composed path: give any part children (or a
`document`, a `model` and a `data` store to the root) to replace what it draws, one part at a
time.

Documentation: **<https://fragiola.com/charts>**. ESM only.

MIT licence.
