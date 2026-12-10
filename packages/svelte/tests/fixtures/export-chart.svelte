<!--
    The chart of tests/export.test.ts: a root with a canvas part (while `withCanvas`) and a child
    that hands `useChartExport()` to the test through `onexport`.
-->
<script lang="ts">
    import ChartCanvas from "../../src/canvas/chart-canvas.svelte";
    import type { CanvasHost } from "../../src/canvas.js";
    import { Chart, type ChartData, type ChartDocument } from "../../src/index.js";
    import type { ChartExport } from "../../src/export.js";
    import ExportProbe from "./export-probe.svelte";
    import { fakeHost } from "./chart.js";

    let {
        document,
        data,
        canvasHost,
        withCanvas = true,
        onexport,
    }: {
        document: ChartDocument;
        data: ChartData;
        canvasHost: CanvasHost;
        withCanvas?: boolean;
        onexport: (exports: ChartExport) => void;
    } = $props();

    const host = fakeHost();
</script>

<Chart.Root {document} {data} {host}>
    {#if withCanvas}
        <ChartCanvas host={canvasHost} />
    {/if}
    <Chart.Plot />
    <ExportProbe {onexport} />
</Chart.Root>
