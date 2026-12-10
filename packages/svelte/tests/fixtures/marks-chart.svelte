<!--
    The charts of tests/marks.test.ts: one `scene` of the bar, point, selected-point, mark and guide
    parts in a root over `document` and `data`, its chart handed to the test through `capture`.
-->
<script lang="ts">
    import type { Mark } from "../../src/index.js";
    import {
        Chart,
        type ChartContextValue,
        type ChartData,
        type ChartDocument,
        type ChartLayout,
        type PointShape,
    } from "../../src/index.js";
    import Capture from "./capture.svelte";
    import { fakeHost } from "./chart.js";

    let {
        scene,
        document,
        data,
        layout,
        shape,
        max,
        seen = [],
        capture,
    }: {
        scene: "bars" | "points" | "kinds" | "selected" | "layout" | "render";
        document: ChartDocument;
        data: ChartData;
        layout?: ChartLayout | undefined;
        shape?: PointShape | undefined;
        max?: number | undefined;
        seen?: unknown[];
        capture?: ((chart: ChartContextValue) => void) | undefined;
    } = $props();

    const host = fakeHost();
</script>

<Chart.Root {document} {data} {host} {layout} insets={{ start: 40, bottom: 20 }}>
    <Chart.Plot>
        {#if scene === "bars"}
            <Chart.Series>
                {#snippet children()}
                    <Chart.Bars />
                {/snippet}
            </Chart.Series>
        {:else if scene === "points"}
            <Chart.Series>
                {#snippet children()}
                    <Chart.Points {shape} {max} />
                {/snippet}
            </Chart.Series>
        {:else if scene === "kinds"}
            <Chart.Series kind="bar" />
            <Chart.Series />
        {:else if scene === "selected"}
            <Chart.SelectedPoints data-testid="bare" />
            <Chart.SelectedPoints data-testid="own">
                {#snippet children(point)}
                    {(seen.push(point), "")}
                    <Chart.Point
                        {point}
                        r={6}
                        class={(state) => (state.selected ? "on" : "off")}
                    />
                {/snippet}
            </Chart.SelectedPoints>
        {:else if scene === "layout"}
            <Chart.Guides />
            <Chart.Guides kind="baseline" data-testid="baselines" />
            <Chart.Marks />
            <Chart.Marks selected data-testid="selected">
                {#snippet children(mark: Mark)}
                    {(seen.push(mark), "")}
                    <Chart.Mark {mark} class="ring" />
                {/snippet}
            </Chart.Marks>
        {:else if scene === "render"}
            <Chart.Series>
                {#snippet children()}
                    <Chart.Bars>
                        {#snippet children(bar)}
                            <Chart.Bar
                                {bar}
                                class={(state) => `s${state.seriesIndex}`}
                                style={(state) => ({ opacity: state.selected ? 1 : 0.5 })}
                            >
                                {#snippet render({ props, state })}
                                    <rect {...props} data-own={state.bar.index}></rect>
                                {/snippet}
                            </Chart.Bar>
                        {/snippet}
                    </Chart.Bars>
                {/snippet}
            </Chart.Series>
        {/if}
    </Chart.Plot>
    {#if capture}<Capture {capture} />{/if}
</Chart.Root>
