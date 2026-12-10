<!--
    The charts of the inner-parts tests of tests/contract.test.ts (Epic #68, Issue #67): the legend
    and the tooltip as their defaults or composed from their inner parts.

    - `default`: `Chart.Legend` and `Chart.Tooltip scope="axis"` with no snippet;
    - `composed`: the same structure written with `Chart.LegendMarker`, `Chart.TooltipItem`, ...;
    - `styled`: the parts' `class`, `style` and `render` as functions of their state, and the app's text;
    - `missing`: values of fields a point may not have, with no format;
    - `outside`: one inner part outside its container (`outside` names it).
-->
<script lang="ts">
    import {
        Chart,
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
        outside,
        capture,
    }: {
        scene: "default" | "composed" | "styled" | "missing" | "outside";
        rows: readonly object[];
        series: readonly SeriesSpec[];
        format?: ChartFormat | undefined;
        outside?: string | undefined;
        capture?: ((chart: ChartContextValue) => void) | undefined;
    } = $props();

    const host = fakeHost();
</script>

<Chart.Root {rows} {series} {host} {format}>
    {#if capture}<Capture {capture} />{/if}
    <Chart.Plot>
        <Chart.Series />
    </Chart.Plot>
    {#if scene === "default"}
        <Chart.Legend />
        <Chart.Tooltip scope="axis" />
    {:else if scene === "composed"}
        <Chart.Legend>
            {#snippet children(entry)}
                <Chart.LegendItem seriesId={entry.id}>
                    <Chart.LegendMarker />
                    <Chart.LegendLabel />
                </Chart.LegendItem>
            {/snippet}
        </Chart.Legend>
        <Chart.Tooltip scope="axis">
            {#snippet children(_target, state)}
                {#if format}<Chart.TooltipTitle />{/if}
                {#each state.points as point (point.seriesId)}
                    <Chart.TooltipItem {point}>
                        <Chart.TooltipMarker />
                        <Chart.TooltipLabel />
                        {#if format}
                            <Chart.TooltipValue />
                            <Chart.TooltipValue field="base" />
                            <Chart.TooltipValue field="size" />
                            <Chart.TooltipValue field="value" />
                        {/if}
                    </Chart.TooltipItem>
                {/each}
            {/snippet}
        </Chart.Tooltip>
    {:else if scene === "styled"}
        <Chart.Legend>
            {#snippet children(entry)}
                <Chart.LegendItem seriesId={entry.id}>
                    <Chart.LegendMarker class={(state) => `swatch-${state.seriesIndex}`} />
                    <Chart.LegendLabel style={(state) => ({ opacity: state.hidden ? 0.5 : 1 })}>
                        {entry.id.toUpperCase()}
                    </Chart.LegendLabel>
                </Chart.LegendItem>
            {/snippet}
        </Chart.Legend>
        <Chart.Tooltip>
            {#snippet children(target)}
                <Chart.TooltipTitle class={(state) => `title-${state.scope}`}>
                    {#snippet render({ props, children })}
                        <section {...props}>{@render children()}</section>
                    {/snippet}
                    Month
                </Chart.TooltipTitle>
                <Chart.TooltipItem point={target}>
                    {#snippet render({ props, state, children })}
                        <p {...props} data-own={state.kind}>{@render children()}</p>
                    {/snippet}
                    <Chart.TooltipMarker class={(state) => `marker-${state.kind}`} />
                    <Chart.TooltipLabel>Cost</Chart.TooltipLabel>
                    <Chart.TooltipValue class={(state) => `value-${state.value}-${state.axisId}`} />
                    <Chart.TooltipValue field="base" class={(state) => `field-${state.field}`}
                        >from {target.fields?.base}</Chart.TooltipValue
                    >
                </Chart.TooltipItem>
            {/snippet}
        </Chart.Tooltip>
    {:else if scene === "missing"}
        <Chart.Tooltip>
            {#snippet children(target)}
                <Chart.TooltipItem point={target}>
                    <Chart.TooltipValue field="size" />
                    <Chart.TooltipValue field="base" />
                    <Chart.TooltipValue />
                </Chart.TooltipItem>
            {/snippet}
        </Chart.Tooltip>
    {:else if outside === "LegendMarker"}
        <Chart.LegendMarker />
    {:else if outside === "LegendLabel"}
        <Chart.LegendLabel />
    {:else if outside === "TooltipTitle"}
        <Chart.TooltipTitle />
    {:else if outside === "TooltipMarker"}
        <Chart.TooltipMarker />
    {:else}
        <Chart.TooltipLabel />
    {/if}
</Chart.Root>
