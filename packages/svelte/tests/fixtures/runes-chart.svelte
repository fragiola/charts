<!--
    The chart of tests/runes.test.ts: a root over LINES (or the `model` given), the app's own
    series element in each `Chart.Series` call, the runes' probe and the app's legend toggle.
-->
<script lang="ts">
    import {
        type AxisEdge,
        Chart,
        type ChartContextValue,
        type ChartData,
        type ChartFormat,
        type ChartModel,
    } from "../../src/index.js";
    import Capture from "./capture.svelte";
    import { createData, fakeHost, LINES } from "./chart.js";
    import RunesLegend from "./runes-legend.svelte";
    import RunesProbe from "./runes-probe.svelte";
    import RunesSeries from "./runes-series.svelte";

    let {
        read,
        model,
        data = createData(),
        format,
        axisId = "x",
        edge,
        legendId = "b",
        capture,
    }: {
        read: Record<string, unknown>;
        model?: ChartModel | undefined;
        data?: ChartData;
        format?: ChartFormat | undefined;
        axisId?: string;
        edge?: AxisEdge | undefined;
        legendId?: string;
        capture?: ((chart: ChartContextValue) => void) | undefined;
    } = $props();

    const host = fakeHost();
</script>

<Chart.Root document={LINES} {model} {data} {host} {format}>
    <Chart.Plot>
        <Chart.Series>
            {#snippet children()}
                <RunesSeries />
            {/snippet}
        </Chart.Series>
    </Chart.Plot>
    <RunesProbe {read} {axisId} {edge} />
    <RunesLegend seriesId={legendId} />
    {#if capture}<Capture {capture} />{/if}
</Chart.Root>
