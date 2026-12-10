<!--
    The axes and gridlines every axes case renders: a root over LINES (or `document`) with insets
    for the axes, and the plot's content picked by `variant`.
-->
<script lang="ts">
    import {
        Chart,
        type ChartAxisState,
        type ChartDocument,
        type ChartFormat,
        type ChartTickFormatter,
    } from "../../src/index.js";
    import AxesProbe from "./axes-probe.svelte";
    import { createData, fakeHost, LINES } from "./chart.js";

    let {
        variant,
        document = LINES,
        format,
        root = {},
        seen = [],
    }: {
        variant: string;
        document?: ChartDocument;
        format?: ChartTickFormatter | undefined;
        root?: Record<string, unknown> & { format?: ChartFormat };
        seen?: ChartAxisState[];
    } = $props();

    const data = createData();
    const host = fakeHost();
</script>

{#snippet labelled(tick: { value: number })}
    <Chart.AxisTick tick={tick as never}>
        <Chart.AxisTickMark />
        <Chart.AxisTickLabel lines={[String(tick.value)]} />
    </Chart.AxisTick>
{/snippet}

<Chart.Root {document} {data} {host} insets={{ start: 40, bottom: 20 }} {...root}>
    <Chart.Plot>
        {#if variant === "default"}
            <Chart.Axis axisId="x" />
            <Chart.Axis axisId="y" />
        {:else if variant === "format"}
            <Chart.Axis axisId="x">
                <Chart.AxisTicks {format} />
            </Chart.Axis>
        {:else if variant === "edges"}
            <Chart.Axis axisId="x">
                <Chart.AxisTicks>
                    {#snippet children(tick)}{@render labelled(tick)}{/snippet}
                </Chart.AxisTicks>
            </Chart.Axis>
            <Chart.Axis axisId="x" edge="top">
                <Chart.AxisTicks>
                    {#snippet children(tick)}{@render labelled(tick)}{/snippet}
                </Chart.AxisTicks>
            </Chart.Axis>
            <Chart.Axis axisId="y">
                <Chart.AxisTicks>
                    {#snippet children(tick)}{@render labelled(tick)}{/snippet}
                </Chart.AxisTicks>
            </Chart.Axis>
            <Chart.Axis axisId="y" edge="end">
                <Chart.AxisTicks>
                    {#snippet children(tick)}{@render labelled(tick)}{/snippet}
                </Chart.AxisTicks>
            </Chart.Axis>
        {:else if variant === "custom"}
            <Chart.Axis axisId="x">
                <Chart.AxisTicks>
                    {#snippet children(tick, axis)}
                        <Chart.AxisTick {tick} data-edge-seen={axis.edge}>
                            <Chart.AxisTickMark length={10} />
                            <Chart.AxisTickLabel offset={3}>t</Chart.AxisTickLabel>
                        </Chart.AxisTick>
                    {/snippet}
                </Chart.AxisTicks>
            </Chart.Axis>
        {:else if variant === "gridlines"}
            <Chart.Gridlines
                axisId="y"
                lineClass={(state) => `grid-${state.axis.dimension}`}
            />
        {:else if variant === "render"}
            <Chart.Axis
                axisId="x"
                class={(state) => `axis-${state.edge}`}
                style={(state) => ({ "--edge": state.edge })}
            >
                {#snippet render({ props, state, children })}
                    <g {...props} data-own={state.dimension}>{@render children()}</g>
                {/snippet}
                <Chart.AxisLine class="line" />
            </Chart.Axis>
        {:else if variant === "rune"}
            <AxesProbe {seen} />
        {/if}
    </Chart.Plot>
</Chart.Root>
