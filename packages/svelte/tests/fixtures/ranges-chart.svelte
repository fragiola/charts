<!--
    The charts of tests/ranges.test.ts: one `scene` of a two-field series from rows (floating bars,
    their tooltip, a range area's edges, its data table), its chart handed to the test through
    `capture`.
-->
<script lang="ts">
    import {
        Chart,
        type ChartBarState,
        type ChartContextValue,
        type ChartFormat,
        type SeriesSpec,
    } from "../../src/index.js";
    import Capture from "./capture.svelte";
    import { fakeHost } from "./chart.js";

    let {
        scene,
        rows,
        series,
        format,
        seen = [],
        capture,
    }: {
        scene: "bars" | "tooltip" | "edges" | "table";
        rows: readonly Record<string, unknown>[];
        series: readonly SeriesSpec[];
        format?: ChartFormat | undefined;
        seen?: ChartBarState[];
        capture?: ((chart: ChartContextValue) => void) | undefined;
    } = $props();

    const host = fakeHost();
</script>

<Chart.Root {rows} {series} {host} {format}>
    {#if scene === "table"}
        <Chart.DataTable rowHeight={20} />
    {:else}
        <Chart.Plot>
            {#if scene === "bars"}
                <Chart.Series>
                    {#snippet children()}
                        <Chart.Bars>
                            {#snippet children(bar)}
                                <Chart.Bar
                                    {bar}
                                    class={(state) => (seen.push(state), "")}
                                />
                            {/snippet}
                        </Chart.Bars>
                    {/snippet}
                </Chart.Series>
            {:else if scene === "edges"}
                <Chart.Series>
                    {#snippet children()}
                        <Chart.Area />
                        <Chart.Line />
                        <Chart.Line edge="base" />
                    {/snippet}
                </Chart.Series>
            {:else}
                <Chart.Series />
            {/if}
        </Chart.Plot>
        {#if scene === "tooltip"}
            <Chart.Tooltip />
        {/if}
    {/if}
    {#if capture}
        <Capture {capture} />
    {/if}
</Chart.Root>
