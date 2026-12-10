<!-- The chart of the server test: every SVG-layer part a page would render. -->
<script lang="ts">
    import {
        Chart,
        type ChartData,
        type ChartModel,
        type Size,
    } from "../../src/index.js";
    import { createData, LINES } from "./chart.js";

    let {
        initialSize,
        model,
        data = createData(),
    }: {
        initialSize?: Size | undefined;
        model?: ChartModel | undefined;
        data?: ChartData | undefined;
    } = $props();
</script>

<Chart.Root
    document={LINES}
    {model}
    {data}
    insets={{ top: 10, bottom: 30, start: 50, end: 10 }}
    {initialSize}
>
    <Chart.Plot aria-label="Two lines">
        <Chart.Gridlines axisId="y" />
        <Chart.Series />
        <Chart.Axis axisId="x" />
        <Chart.Axis axisId="y" />
        <Chart.Crosshair />
        <Chart.Brush />
        <Chart.SelectedPoints />
        <Chart.FocusIndicator />
    </Chart.Plot>
    <Chart.Tooltip />
    <Chart.Legend />
    <Chart.LiveRegion format={() => ""} />
</Chart.Root>
