<!--
    A control outside the root: the chart through a chart ref (`useChartRef`), and whether it is
    zoomed through a selector given that ref. Each value the selector takes is pushed to `seen`.
-->
<script lang="ts">
    import {
        Chart,
        type ChartRef,
        type ChartState,
        useChartRef,
        useChartSelector,
    } from "../../src/index.js";
    import { createData, fakeHost, LINES } from "./chart.js";

    let {
        show = true,
        seen,
        expose,
    }: {
        show?: boolean;
        seen: boolean[];
        expose: (chart: ChartRef) => void;
    } = $props();

    const chart = useChartRef();
    // svelte-ignore state_referenced_locally
    expose(chart);
    const zoomed = useChartSelector(
        (state: ChartState) => Object.keys(state.viewport).length > 0,
        { chart },
    );
    $effect.pre(() => {
        seen.push(zoomed.current ?? false);
    });

    const data = createData();
    const host = fakeHost();
</script>

<button
    type="button"
    aria-label="Reset"
    data-ready={chart.current ? "" : undefined}
    disabled={!zoomed.current}
    onclick={() => chart.current?.model.run("viewport.reset", {})}
></button>
{#if show}
    <Chart.Root document={LINES} {data} {host} chartRef={chart}>
        <Chart.Plot aria-label="chart" />
    </Chart.Root>
{/if}
