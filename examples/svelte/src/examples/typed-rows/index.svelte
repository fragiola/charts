<script lang="ts">
    import type { PointRef } from "@fragiola/charts-svelte";
    import { chartFormat } from "@fragiola/charts-svelte/format";
    import { format } from "../_kit/format";
    import { Chart, NAMES, SALES, SERIES, type Types } from "./chart";
    import StoresSwitch from "./stores-switch.svelte";
    import { styles } from "./styles";

    // Typed ids on the rows path. A chart made from `rows` and `series` has ids too: each series
    // is named after the field it measures and the axes are `x` and `y`. `chart.ts` reads them
    // from the spec into the registry and binds it with `typedChart`, so a part's `seriesId`, a
    // rune's argument, a `bind:` value and a command's payload are checked like those of a chart
    // made from a document. Change `"stores"` to `"store"` below and it does not compile; in
    // `chart.ts` the series are checked against the rows' type (`defineSeries<Sale>()`) the same
    // way.

    const chartValues = chartFormat({ locale: "en" });
    /** room for the legend over the plot */
    const insets = { top: 40 };

    // a `bind:selection` typed by the registry: `point.seriesId` is "online" | "stores"
    let selection = $state.raw<readonly PointRef<Types>[]>([]);
    const picked = $derived.by(() => {
        const point = selection[0];
        if (!point) return "Click a bar";
        const row = SALES[point.index];
        return `${NAMES[point.seriesId]}, ${row?.quarter}: ${format.number(row?.[point.seriesId] ?? 0)} thousand`;
    });
</script>

<figure class={styles.figure}>
    <figcaption class={styles.caption}>Sales per quarter of 2025, thousands of dollars</figcaption>
    <Chart.Root
        bind:selection
        rows={SALES}
        series={SERIES}
        format={chartValues}
        {insets}
        data-testid="chart"
        class={styles.root}
    >
        <div class={styles.bar}>
            <StoresSwitch />
            <output data-testid="picked" class={styles.picked}>{picked}</output>
        </div>
        <div class={styles.frame}>
            <Chart.Plot
                aria-label="Sales per quarter of 2025, online and in stores"
                aria-roledescription="bar chart"
                class={styles.plot}
            >
                <Chart.Gridlines axisId="y" lineClass={styles.gridline} />
                <Chart.Series class={styles.series} />
                <Chart.Axis axisId="x" class={styles.axis} />
                <Chart.Axis axisId="y" class={styles.axis} />
                <Chart.FocusIndicator r={6} class={styles.focusIndicator} />
            </Chart.Plot>
            <Chart.Legend role="group" aria-label="Channels" class={styles.legend}>
                {#snippet children(series)}
                    <Chart.LegendItem seriesId={series.id} class={styles.legendItem}>
                        <Chart.LegendMarker class={styles.swatch(series.id)} />
                        <Chart.LegendLabel>{NAMES[series.id]}</Chart.LegendLabel>
                    </Chart.LegendItem>
                {/snippet}
            </Chart.Legend>
        </div>
    </Chart.Root>
</figure>
