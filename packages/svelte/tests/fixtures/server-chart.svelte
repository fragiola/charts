<!--
    The chart of the server test: every SVG-layer part a page would render; with `painted`, the
    painter parts and the data table too.
-->
<script lang="ts">
    import ChartCanvas from "../../src/canvas/chart-canvas.svelte";
    import ChartCrosshairCanvas from "../../src/canvas/chart-crosshair-canvas.svelte";
    import {
        Chart,
        type ChartData,
        type ChartModel,
        type Size,
    } from "../../src/index.js";
    import ChartWebgl from "../../src/webgl/chart-webgl.svelte";
    import { createData, LINES } from "./chart.js";

    let {
        initialSize,
        model,
        data = createData(),
        painted = false,
    }: {
        initialSize?: Size | undefined;
        model?: ChartModel | undefined;
        data?: ChartData | undefined;
        painted?: boolean;
    } = $props();
</script>

<Chart.Root
    document={LINES}
    {model}
    {data}
    insets={{ top: 10, bottom: 30, start: 50, end: 10 }}
    {initialSize}
>
    {#if painted}
        <ChartCanvas />
        <ChartWebgl />
    {/if}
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
    {#if painted}
        <ChartCrosshairCanvas />
        <Chart.DataTable rowHeight={20} />
    {/if}
    <Chart.Tooltip />
    <Chart.Legend />
    <Chart.LiveRegion format={() => ""} />
</Chart.Root>
