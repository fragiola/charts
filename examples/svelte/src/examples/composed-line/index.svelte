<script lang="ts">
    import { Chart, type ChartDocument } from "@fragiola/charts-svelte";
    import { demo } from "../_kit/data";
    import { format } from "../_kit/format";
    import { styles } from "./styles";

    // Fully composed: nothing here is a default. The document says what there is (two line series
    // on a UTC time axis and a linear one), the data store holds their values, and every part is
    // replaced by the app's own: the line, each tick's mark and label, the crosshair's line and
    // marker, the tooltip's content and the legend's items. The few-lines examples (`basic-line`,
    // `time-lines`) are these same parts with no `children` snippet. Wheel zooms, drag pans, a
    // double click resets; the legend hides a series.

    const NAMES: Record<string, string> = { solar: "Solar", wind: "Wind" };

    const DOCUMENT: ChartDocument = {
        version: 1,
        axes: [
            { id: "day", dimension: "x", scale: "time", timeZone: "UTC" },
            { id: "output", dimension: "y", scale: "linear", nice: true },
        ],
        series: [
            { id: "solar", kind: "line", xAxisId: "day", yAxisId: "output" },
            { id: "wind", kind: "line", xAxisId: "day", yAxisId: "output" },
        ],
    };

    /** The room the axes' labels take around the plot, in pixels. */
    const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

    const data = demo.energy();
</script>

<figure class={styles.figure}>
    <figcaption class={styles.caption}>Daily output in 2025, MWh</figcaption>
    <Chart.Root document={DOCUMENT} {data} insets={INSETS} data-testid="chart" class={styles.root}>
        <Chart.Plot
            aria-label="Daily output of the solar and wind farms in 2025"
            aria-roledescription="line chart"
            class={styles.plot}
        >
            <Chart.Gridlines axisId="output" lineClass={styles.gridline} />
            <!-- the series' colour, from the part's state -->
            <Chart.Series itemClass={styles.series}>
                {#snippet children()}
                    <Chart.Line class={styles.line} />
                {/snippet}
            </Chart.Series>
            <Chart.Axis axisId="day">
                <Chart.AxisLine class={styles.axisLine} />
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
            <Chart.Axis axisId="output">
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
                <span class={styles.tooltipDay}>{format.day(target.x)}</span>
                <span class={styles.tooltipValue}>{format.number(target.y)} MWh</span>
            {/snippet}
        </Chart.Tooltip>
        <Chart.Legend role="group" aria-label="Series" class={styles.legend}>
            {#snippet children(series)}
                <Chart.LegendItem seriesId={series.id} class={styles.legendItem}>
                    <span aria-hidden="true" class={styles.swatch(series.id)}></span>
                    {NAMES[series.id]}
                </Chart.LegendItem>
            {/snippet}
        </Chart.Legend>
    </Chart.Root>
</figure>
