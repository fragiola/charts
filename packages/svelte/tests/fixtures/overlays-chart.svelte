<!--
    The charts of tests/overlays.test.ts: one `scene` of the crosshair, tooltip, focus indicator and
    brush parts in a root over LINES, its chart handed to the test through `capture`.
-->
<script lang="ts">
    import {
        Chart,
        type ChartContextValue,
        type ChartFormat,
    } from "../../src/index.js";
    import Capture from "./capture.svelte";
    import { createData, fakeHost, LINES } from "./chart.js";
    import OverlaysProbe from "./overlays-probe.svelte";

    let {
        scene,
        format,
        seen = [],
        capture,
    }: {
        scene: "hover" | "snippets" | "focus" | "brush" | "focusable-brush" | "runes";
        format?: ChartFormat | undefined;
        seen?: unknown[];
        capture?: ((chart: ChartContextValue) => void) | undefined;
    } = $props();

    const data = createData();
    const host = fakeHost();
</script>

<Chart.Root document={LINES} {data} {host} {format} insets={{ start: 40, bottom: 20 }}>
    <Chart.Plot aria-label="Temperature">
        {#if scene === "hover"}
            <Chart.Crosshair />
        {:else if scene === "snippets"}
            <Chart.Crosshair scope="axis">
                {#snippet children(state)}
                    <Chart.CrosshairLine
                        axisId="x"
                        class={(line) => `at-${line.dimension}`}
                        style={(line) => ({ opacity: line.targeted ? 1 : 0.5 })}
                    >
                        {#snippet render({ props, state: line })}
                            {(seen.push(line.value), "")}
                            <line {...props} data-own={line.axisId}></line>
                        {/snippet}
                    </Chart.CrosshairLine>
                    <Chart.CrosshairLine axisId="y" />
                    <g data-charts-part="count">{state.points.length}</g>
                {/snippet}
            </Chart.Crosshair>
        {:else if scene === "focus"}
            <Chart.FocusIndicator class="ring" />
        {:else if scene === "brush"}
            <Chart.Brush />
            <Chart.BrushHandle edge="start" />
            <Chart.BrushHandle edge="end" size={10} valueText={(state) => `to ${state.value}`} />
        {:else if scene === "focusable-brush"}
            <Chart.Brush
                focusable
                valueText={(state) => `${state.view.ranges[0]?.range[0]} on`}
            />
        {/if}
    </Chart.Plot>
    {#if scene === "hover"}
        <Chart.Tooltip offset={0} />
    {:else if scene === "snippets"}
        <Chart.Tooltip scope="axis">
            {#snippet children(target, state)}
                {target.seriesId}:{state.points.map((point) => point.seriesId).join(",")}
            {/snippet}
        </Chart.Tooltip>
    {:else if scene === "runes"}
        <OverlaysProbe />
    {/if}
    {#if capture}<Capture {capture} />{/if}
</Chart.Root>
