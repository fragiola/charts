<!--
    A root with its props from the test (`rerender` changes them), a plot with its series, and,
    on demand, the axes, the overlay parts and a component of the test's inside the root.
-->
<script lang="ts">
    import type { Component } from "svelte";
    import { Chart, type ChartContextValue } from "../../src/index.js";
    import Capture from "./capture.svelte";
    import { fakeHost } from "./chart.js";

    let {
        capture,
        axes = false,
        overlays = false,
        inside,
        insideProps = {},
        ...props
    }: {
        capture?: ((chart: ChartContextValue) => void) | undefined;
        axes?: boolean;
        overlays?: boolean;
        inside?: Component<Record<string, unknown>> | undefined;
        insideProps?: Record<string, unknown>;
        [key: string]: unknown;
    } = $props();

    const host = fakeHost();
</script>

<Chart.Root {host} {...props}>
    <Chart.Plot aria-label="chart">
        {#if axes}<Chart.Gridlines axisId="y" />{/if}
        <Chart.Series />
        {#if axes}
            <Chart.Axis axisId="x" />
            <Chart.Axis axisId="y" />
        {/if}
        {#if overlays}<Chart.Crosshair />{/if}
    </Chart.Plot>
    {#if overlays}
        <Chart.Tooltip />
        <Chart.Legend />
        <Chart.Empty />
    {/if}
    {#if inside}{@const Inside = inside}<Inside {...insideProps} />{/if}
    {#if capture}<Capture {capture} />{/if}
</Chart.Root>
