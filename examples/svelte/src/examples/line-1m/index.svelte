<script lang="ts">
    import { Chart, type ChartDocument } from "@fragiola/charts-svelte";
    import { demo } from "../_kit/data";
    import { format } from "../_kit/format";
    import DrawnPoints from "./drawn-points.svelte";
    import { styles } from "./styles";

    // A million points in SVG, with no canvas. The two series hold 500 000 values each in typed
    // arrays; the engine downsamples what is in view to about what the plot's pixels can show
    // (the lowest and the highest point of each pixel column), so each line is one `path` of a
    // few thousand points whatever the zoom. Zoom in far enough and every point is drawn. The
    // hover still finds the real nearest point, and the keyboard walks every one of them.

    const POINTS = 500_000;
    const IDS = ["north", "south"] as const;
    const NAMES: Record<string, string> = { north: "North", south: "South" };

    const DOCUMENT: ChartDocument = {
        version: 1,
        axes: [
            { id: "time", dimension: "x", scale: "time", timeZone: "UTC" },
            { id: "value", dimension: "y", scale: "linear", nice: true },
        ],
        series: IDS.map((id) => ({
            id,
            kind: "line" as const,
            xAxisId: "time",
            yAxisId: "value",
        })),
    };

    const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

    const data = demo.walks(IDS, POINTS);
</script>

<figure class={styles.figure}>
    <figcaption class={styles.caption}>Two sensors, one reading a minute: 1,000,000 points</figcaption>
    <Chart.Root document={DOCUMENT} {data} insets={INSETS} data-testid="chart" class={styles.root}>
        <Chart.Plot
            aria-label="Readings of the North and South sensors, one a minute"
            aria-roledescription="line chart"
            class={styles.plot}
        >
            <Chart.Gridlines axisId="value" lineClass={styles.gridline} />
            <Chart.Series>
                {#snippet children()}
                    <Chart.Line>
                        {#snippet render({ props, state })}
                            <path {...props} class={[styles.series(state), styles.line]} />
                        {/snippet}
                    </Chart.Line>
                {/snippet}
            </Chart.Series>
            <Chart.Axis axisId="time">
                <Chart.AxisTicks>
                    {#snippet children(tick, axis)}
                        <Chart.AxisTick {tick}>
                            <line y2={5} class={styles.tickMark} />
                            <text y={20} text-anchor="middle" class={styles.tickLabel}>
                                {format.tick(tick.value, axis.interval)}
                            </text>
                        </Chart.AxisTick>
                    {/snippet}
                </Chart.AxisTicks>
            </Chart.Axis>
            <Chart.Axis axisId="value">
                <Chart.AxisTicks>
                    {#snippet children(tick)}
                        <Chart.AxisTick {tick}>
                            <text x={-8} dy="0.32em" text-anchor="end" class={styles.tickLabel}>
                                {format.number(tick.value)}
                            </text>
                        </Chart.AxisTick>
                    {/snippet}
                </Chart.AxisTicks>
            </Chart.Axis>
            <Chart.Crosshair>
                {#snippet children(crosshair)}
                    <Chart.CrosshairLine class={styles.crosshairLine} />
                    <Chart.CrosshairMarker class={styles.crosshairMarker(crosshair)} />
                {/snippet}
            </Chart.Crosshair>
            <Chart.FocusIndicator r={6} class={styles.focusIndicator} />
        </Chart.Plot>
        <Chart.Tooltip data-testid="tooltip" offset={12} class={styles.tooltip}>
            {#snippet children(target)}
                <span class={styles.tooltipSeries(target.seriesId)}>{NAMES[target.seriesId]}</span>
                <span class={styles.tooltipTime}>{format.instant(target.x)}</span>
                <span class={styles.tooltipValue}>{format.number(target.y)}</span>
            {/snippet}
        </Chart.Tooltip>
        <Chart.Legend role="group" aria-label="Sensors" class={styles.legend}>
            {#snippet children(series)}
                <Chart.LegendItem seriesId={series.id} class={styles.legendItem}>
                    <span aria-hidden="true" class={styles.swatch(series.id)}></span>
                    {NAMES[series.id]}
                </Chart.LegendItem>
            {/snippet}
        </Chart.Legend>
        <!-- inside the root, where `useChartView` finds the view -->
        <DrawnPoints total={POINTS * IDS.length} />
    </Chart.Root>
</figure>
