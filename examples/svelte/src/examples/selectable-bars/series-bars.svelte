<script lang="ts">
    import { Chart, useChartSeries } from "@fragiola/charts-svelte";
    import { styles } from "./styles";

    // A series' bars, coloured from the series' state (the enclosing `Chart.Series` call's); hover
    // and selection reach each bar as its `data-*` state.

    const series = useChartSeries();
</script>

<Chart.Bars>
    {#snippet children(bar)}
        <Chart.Bar {bar} class={[styles.series(series.state), styles.bar]} />
    {/snippet}
</Chart.Bars>
