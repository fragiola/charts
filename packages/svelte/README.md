# @fragiola/charts-svelte

The Svelte 5 adapter of [Fragiola Charts](https://fragiola.com/charts): composable, headless
primitives (`Chart.Root`, `Plot`, `Series`, `Line`, `Area`, `Bars`, `Points`, `Axis`, `AxisTicks`,
`Gridlines`, `Tooltip`, `Crosshair`, `Brush`, `BrushHandle`, `Legend`, `Empty`, `FocusIndicator`,
`LiveRegion`, ...) and runes (`useChart`, `useChartRef`, `useChartSelector`, `useChartSeries`,
`useChartAxis`, `useChartHover`, `useChartLegendItem`, `useChartSummary`, ...) over
`@fragiola/charts`, which it re-exports whole. The parts render SVG with the same contract as the
React package: the same elements, `data-*` attributes, state, keyboard and ARIA. It ships no CSS,
no text and no accessible names of its own: every mark is yours to style, through `class`,
`style`, the `render` snippet and `data-*`.

```sh
pnpm add @fragiola/charts-svelte svelte
```

## A chart in a few lines

Give the root an array of objects and one entry per series. The scales, the axes (`"x"` and
`"y"`), the domains and the ticks are inferred, and a part with no snippet draws its default
structure:

```svelte
<script lang="ts">
    import { Chart, type SeriesSpec } from "@fragiola/charts-svelte";

    const sales = [
        { month: "Jan", revenue: 42 },
        { month: "Feb", revenue: 48 },
        { month: "Mar", revenue: 45 },
    ];
    const series: SeriesSpec[] = [{ kind: "line", x: "month", y: "revenue" }];
</script>

<Chart.Root rows={sales} {series} aspect={2}>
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
```

Give any part a `children` snippet (or a `document`, a `model` and a `data` store to the root) to
replace what it draws, one part at a time: `{#snippet children(series)}` in `Chart.Series`,
`{#snippet children(tick, axis)}` in `Chart.AxisTicks`. The root's state is a command like any
other: `bind:viewport`, `bind:hiddenSeries`, `bind:selection`, `bind:brush` and
`bind:focusedPoint`, with `onviewportchange` and the other callbacks beside them.

`typedChart<Types>()` gives the same components with your series and axis ids bound, so a typo is
a compile error under `svelte-check`. See
[the Svelte page of the reference](https://fragiola.com/charts/docs/api/svelte).

Documentation: **<https://fragiola.com/charts>**. ESM only, Svelte 5 with runes.

MIT licence.
