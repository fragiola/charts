<!--
    `bind:hiddenSeries` and `bind:viewport` on the root, the app's values in `$state`, shown in an
    `output`; the test reads and writes them through `expose`.
-->
<script lang="ts">
    import {
        Chart,
        type ChartContextValue,
        type Viewport,
    } from "../../src/index.js";
    import Capture from "./capture.svelte";
    import { createData, fakeHost, LINES } from "./chart.js";

    let {
        capture,
        expose,
    }: {
        capture: (chart: ChartContextValue) => void;
        expose: (values: {
            hidden: readonly string[];
            viewport: Viewport;
        }) => void;
    } = $props();

    let hidden: readonly string[] = $state([]);
    let viewport: Viewport = $state({});
    // svelte-ignore state_referenced_locally
    expose({
        get hidden() {
            return hidden;
        },
        set hidden(value) {
            hidden = value;
        },
        get viewport() {
            return viewport;
        },
        set viewport(value) {
            viewport = value;
        },
    });

    const data = createData();
    const host = fakeHost();
</script>

<Chart.Root
    document={LINES}
    {data}
    {host}
    bind:hiddenSeries={hidden}
    bind:viewport
>
    <Chart.Plot aria-label="chart">
        <Chart.Series />
    </Chart.Plot>
    <Capture {capture} />
</Chart.Root>
<output>{hidden.join(",")}</output>
