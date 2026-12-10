<!--
    The charts of tests/format.test.ts: the y axis' ticks labelled by `ChartAxisTickLabels` in a
    locale (`labels`), or the default x axis and tooltip written by the root's `format`.
-->
<script lang="ts">
    import type { NumberNotation } from "../../src/format.js";
    import ChartAxisTickLabels from "../../src/format/chart-axis-tick-labels.svelte";
    import {
        Chart,
        type ChartContextValue,
        type ChartFormat,
    } from "../../src/index.js";
    import Capture from "./capture.svelte";
    import { createData, fakeHost, LINES } from "./chart.js";

    let {
        labels = false,
        locale,
        notation,
        format,
        capture,
    }: {
        labels?: boolean;
        locale?: string | undefined;
        notation?: NumberNotation | undefined;
        format?: ChartFormat | undefined;
        capture?: ((chart: ChartContextValue) => void) | undefined;
    } = $props();

    const host = fakeHost();
    const data = createData();
</script>

<Chart.Root document={LINES} {data} {host} {format}>
    <Chart.Plot>
        {#if labels}
            <Chart.Axis axisId="y">
                <ChartAxisTickLabels {locale} {notation} />
            </Chart.Axis>
        {:else}
            <Chart.Axis axisId="x" />
        {/if}
    </Chart.Plot>
    {#if !labels}<Chart.Tooltip />{/if}
    {#if capture}<Capture {capture} />{/if}
</Chart.Root>
