<!--
    The charts of tests/painters.test.ts: one painter part (`part`) in a root over `document` and
    `data`, with its props from the test (`rerender` changes them), `ownCanvas`: the canvas part
    through a `render` snippet; the painter it binds is handed
    to the test through `onpainter`, the chart through `capture`.
-->
<script lang="ts">
    import ChartCanvas from "../../src/canvas/chart-canvas.svelte";
    import ChartCrosshairCanvas from "../../src/canvas/chart-crosshair-canvas.svelte";
    import ChartMarksCanvas from "../../src/canvas/chart-marks-canvas.svelte";
    import {
        Chart,
        type ChartContextValue,
        type ChartData,
        type ChartDocument,
        type ChartLayout,
        type Mark,
        type MarkStyle,
    } from "../../src/index.js";
    import ChartMarksWebgl from "../../src/webgl/chart-marks-webgl.svelte";
    import ChartWebgl from "../../src/webgl/chart-webgl.svelte";
    import ChartWorkerCanvas from "../../src/worker/chart-worker-canvas.svelte";
    import Capture from "./capture.svelte";
    import { fakeHost } from "./chart.js";

    let {
        part,
        document,
        data,
        layout,
        partProps = {},
        ownCanvas = false,
        onpainter,
        capture,
    }: {
        part: "canvas" | "crosshair" | "marks" | "webgl" | "marks-webgl" | "worker";
        document: ChartDocument;
        data: ChartData;
        layout?: ChartLayout | undefined;
        partProps?: Record<string, unknown>;
        ownCanvas?: boolean;
        onpainter?: ((painter: unknown) => void) | undefined;
        capture?: ((chart: ChartContextValue) => void) | undefined;
    } = $props();

    const host = fakeHost();
    const noStyle = (_mark: Mark): MarkStyle | null => null;
    let painter: unknown = $state.raw(null);
    $effect(() => {
        onpainter?.(painter);
    });
    // the props the test gives the part
    const own = $derived(partProps as { host?: never });
</script>

<Chart.Root {document} {data} {host} {layout}>
    {#if part === "canvas" && ownCanvas}
        <ChartCanvas {...own} bind:painter={() => painter as never, (value) => (painter = value)}>
            {#snippet render({ props, state })}
                <canvas {...props} data-own={state.panning ? "panning" : "idle"}></canvas>
            {/snippet}
        </ChartCanvas>
        <Chart.Plot />
    {:else if part === "canvas"}
        <ChartCanvas {...own} bind:painter={() => painter as never, (value) => (painter = value)} />
        <Chart.Plot />
    {:else if part === "crosshair"}
        <Chart.Plot />
        <ChartCrosshairCanvas {...own} bind:painter={() => painter as never, (value) => (painter = value)} />
    {:else if part === "marks"}
        <ChartMarksCanvas markStyle={noStyle} {...own} bind:painter={() => painter as never, (value) => (painter = value)} />
        <Chart.Plot>
            <Chart.Marks hovered data-testid="hovered" />
        </Chart.Plot>
    {:else if part === "webgl"}
        <ChartWebgl {...own} bind:painter={() => painter as never, (value) => (painter = value)} />
    {:else if part === "marks-webgl"}
        <ChartMarksWebgl markStyle={noStyle} {...own} bind:painter={() => painter as never, (value) => (painter = value)} />
    {:else}
        <ChartWorkerCanvas worker={() => undefined} {...own} bind:painter={() => painter as never, (value) => (painter = value)} />
    {/if}
    {#if capture}<Capture {capture} />{/if}
</Chart.Root>
