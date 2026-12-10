<!--
    The charts of tests/rules.test.ts: one `scene` of a rule series from rows (bare rules, capped
    rules with their state, rules from `Chart.Rules cap`, the default structure, both ends'
    points), its chart handed to the test through `capture`.
-->
<script lang="ts">
    import {
        Chart,
        type ChartContextValue,
        type ChartRuleState,
        type SeriesSpec,
    } from "../../src/index.js";
    import Capture from "./capture.svelte";
    import { fakeHost } from "./chart.js";

    let {
        scene,
        rows,
        series,
        seen = [],
        capture,
    }: {
        scene: "rules" | "capped" | "rules-cap" | "default" | "ends";
        rows: readonly Record<string, unknown>[];
        series: readonly SeriesSpec[];
        seen?: ChartRuleState[];
        capture?: ((chart: ChartContextValue) => void) | undefined;
    } = $props();

    const host = fakeHost();
</script>

<Chart.Root {rows} {series} {host}>
    <Chart.Plot>
        {#if scene === "default"}
            <Chart.Series />
        {:else}
            <Chart.Series>
                {#snippet children()}
                    {#if scene === "rules"}
                        <Chart.Rules />
                    {:else if scene === "rules-cap"}
                        <Chart.Rules cap={4} />
                    {:else if scene === "capped"}
                        <Chart.Rules>
                            {#snippet children(rule)}
                                <Chart.Rule
                                    {rule}
                                    cap={6}
                                    class={(state) => (seen.push(state), undefined)}
                                />
                            {/snippet}
                        </Chart.Rules>
                    {:else}
                        <Chart.Points />
                        <Chart.Points end="base" />
                    {/if}
                {/snippet}
            </Chart.Series>
        {/if}
    </Chart.Plot>
    {#if capture}
        <Capture {capture} />
    {/if}
</Chart.Root>
