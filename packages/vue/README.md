# @fragiola/charts-vue

The Vue adapter of [Fragiola Charts](https://fragiola.com/charts): composable, headless
primitives (`Chart.Root`, `Plot`, `Series`, `Line`, `Area`, `Bars`, `Points`, `Axis`, `AxisTicks`,
`Gridlines`, `Tooltip`, `Crosshair`, `Brush`, `BrushHandle`, `Legend`, `Empty`, `FocusIndicator`,
`LiveRegion`, ...) and composables (`useChart`, `useChartRef`, `useChartSelector`,
`useChartSeries`, `useChartAxis`, `useChartHover`, `useChartLegendItem`, `useChartSummary`, ...)
over `@fragiola/charts`, which it re-exports whole. The parts render SVG with the same contract as
the React package: the same elements, `data-*` attributes, state, keyboard and ARIA. It ships no
CSS, no text and no accessible names of its own: every mark is yours to style, through `class`,
`style`, `as`, the `#render` slot and `data-*`.

```sh
pnpm add @fragiola/charts-vue vue
```

## A chart in a few lines

Give the root an array of objects and one entry per series. The scales, the axes (`"x"` and
`"y"`), the domains and the ticks are inferred, and a part with no slot draws its default
structure:

```vue
<script setup lang="ts">
import { Chart, type SeriesSpec } from "@fragiola/charts-vue";

const sales = [
    { month: "Jan", revenue: 42 },
    { month: "Feb", revenue: 48 },
    { month: "Mar", revenue: 45 },
];
const series: SeriesSpec[] = [{ kind: "line", x: "month", y: "revenue" }];
</script>

<template>
    <Chart.Root :rows="sales" :series="series" :aspect="2">
        <Chart.Plot aria-label="Revenue per month" aria-roledescription="line chart">
            <Chart.Gridlines axis-id="y" />
            <Chart.Series />
            <Chart.Axis axis-id="x" />
            <Chart.Axis axis-id="y" />
            <Chart.Crosshair />
            <Chart.FocusIndicator r="6" />
        </Chart.Plot>
        <Chart.Tooltip />
    </Chart.Root>
</template>
```

Give any part a slot (or a `document`, a `model` and a `data` store to the root) to replace what
it draws, one part at a time: `<Chart.Series v-slot="{ series }">`, `<Chart.AxisTicks
v-slot="{ tick, axis }">`, `<Chart.Legend v-slot="{ series }">`. The root's state is a command
like any other: `v-model:viewport`, `v-model:hidden-series`, `v-model:selection`, `v-model:brush`
and `v-model:focused-point`, with `@viewport-change` and the other events beside them.

`typedChart<Types>()` gives the same components with your series and axis ids bound, so a typo
is a compile error under `vue-tsc`.

`Chart.DataTable` is the chart's data as a sortable, virtualised table, the accessible
alternative to the marks. The renderers are opt-in entries, as in the core: `ChartCanvas`,
`ChartCrosshairCanvas` and `ChartMarksCanvas` from `@fragiola/charts-vue/canvas`, `ChartWebgl` and
`ChartMarksWebgl` from `/webgl`, `ChartWorkerCanvas` from `/worker`; `chartFormat` and
`ChartAxisTickLabels` from `/format` write values with `Intl`. See
[the Vue page of the reference](https://fragiola.com/charts/docs/api/vue).

Documentation: **<https://fragiola.com/charts>**. ESM only.

MIT licence.
