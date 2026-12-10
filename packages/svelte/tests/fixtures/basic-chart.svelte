<!--
    A root over LINES (or the props given) with a plot and its series, and the chart handed to the
    test through `capture`.
-->
<script lang="ts">
    import { Chart, type ChartContextValue } from "../../src/index.js";
    import { createData, fakeHost, LINES } from "./chart.js";
    import Capture from "./capture.svelte";

    let {
        capture,
        ...props
    }: {
        capture?: ((chart: ChartContextValue) => void) | undefined;
        [key: string]: unknown;
    } = $props();

    const data = createData();
    const host = fakeHost();
</script>

<Chart.Root document={LINES} {data} {host} {...props}>
    <Chart.Plot aria-label="chart">
        <Chart.Series />
    </Chart.Plot>
    {#if capture}<Capture {capture} />{/if}
</Chart.Root>
