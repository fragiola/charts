<!--
    The charts of tests/bubbles.test.ts: a bubble series from rows, one `scene` (its points as
    they are, its points at half their radius, the focus indicator alone).
-->
<script lang="ts">
    import { Chart, type SeriesSpec } from "../../src/index.js";
    import { fakeHost } from "./chart.js";

    let {
        scene,
        rows,
        series,
    }: {
        scene: "points" | "half" | "focus";
        rows: readonly Record<string, unknown>[];
        series: readonly SeriesSpec[];
    } = $props();

    const host = fakeHost();
</script>

<Chart.Root {rows} {series} {host}>
    <Chart.Plot aria-label="Countries">
        {#if scene === "focus"}
            <Chart.FocusIndicator />
        {:else}
            <Chart.Series>
                {#snippet children()}
                    {#if scene === "points"}
                        <Chart.Points />
                    {:else}
                        <Chart.Points>
                            {#snippet children(point)}
                                <Chart.Point {point} r={(point.r ?? 0) / 2} />
                            {/snippet}
                        </Chart.Points>
                    {/if}
                {/snippet}
            </Chart.Series>
        {/if}
    </Chart.Plot>
</Chart.Root>
