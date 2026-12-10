<script lang="ts">
    import { Chart, type ChartDocument } from "@fragiola/charts-svelte";
    import { announce } from "../_kit/announce";
    import { CITY_IDS, demo } from "../_kit/data";
    import { format } from "../_kit/format";
    import DataSummary from "./data-summary.svelte";
    import DataTable from "./data-table.svelte";
    import KeysHelp from "./keys-help.svelte";
    import { styles } from "./styles";

    // A chart for the keyboard and for a screen reader. The plot is one tab stop, and the focus
    // has three levels: the chart, a series, a point. An arrow enters the series and walks them,
    // Enter opens one and walks its points, Up and Down change series at the same place, Escape
    // goes back up, + and - zoom, Enter on a point selects it, ? says the keys. The library gives
    // the behaviour and data: typed records of what happened, and the chart's summary as counts
    // and extents. The name, the summary's sentences, every announced sentence, the keys' help
    // and the table's words are this file's (and `_kit/announce.ts`'s).

    const NAMES: Record<string, string> = { lisbon: "Lisbon", porto: "Porto" };
    const nameOf = (seriesId: string) => NAMES[seriesId] ?? seriesId;

    const DOCUMENT: ChartDocument = {
        version: 1,
        axes: [
            { id: "day", dimension: "x", scale: "time", timeZone: "UTC" },
            { id: "temperature", dimension: "y", scale: "linear", nice: true },
        ],
        series: CITY_IDS.map((id) => ({
            id,
            kind: "line" as const,
            xAxisId: "day",
            yAxisId: "temperature",
        })),
    };

    const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

    /** The live region's sentences: the records are the library's, the words are yours. */
    const formatAnnouncement = announce.formatter({
        seriesName: nameOf,
        x: format.day,
        y: (value) => `${format.number(value)} degrees`,
    });

    const data = demo.temperatures();
    const uid = $props.id();
    const summaryId = `${uid}-summary`;
    const factsId = `${uid}-facts`;
</script>

<div class={styles.layout}>
    <p id={summaryId} class={styles.summary}>
        Daily mean temperature in Lisbon and Porto through 2025, 365 days each. Both peak in late
        July; Lisbon stays about two degrees warmer.
    </p>
    <Chart.Root document={DOCUMENT} {data} insets={INSETS} class={styles.chart}>
        <DataSummary id={factsId} />
        <div data-testid="chart" class={styles.frame}>
            <Chart.Plot
                aria-label="Daily mean temperature, Lisbon and Porto, 2025"
                aria-roledescription="line chart"
                aria-describedby={`${summaryId} ${factsId}`}
                class={styles.plot}
            >
                <Chart.Gridlines axisId="temperature" lineClass={styles.gridline} />
                <!-- the series' colour and dash, from the part's state -->
                <Chart.Series itemClass={styles.series}>
                    {#snippet children()}
                        <Chart.Line class={styles.line} />
                    {/snippet}
                </Chart.Series>
                <Chart.Brush class={styles.brush} />
                <Chart.Axis axisId="day">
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
                <Chart.Axis axisId="temperature">
                    <Chart.AxisTicks>
                        {#snippet children(tick)}
                            <Chart.AxisTick {tick}>
                                <text x={-8} dy="0.32em" text-anchor="end" class={styles.tickLabel}>
                                    {format.number(tick.value)}°
                                </text>
                            </Chart.AxisTick>
                        {/snippet}
                    </Chart.AxisTicks>
                </Chart.Axis>
                <Chart.SelectedPoints>
                    {#snippet children(point)}
                        <Chart.Point {point} class={styles.selectedPoint(point.seriesId)} />
                    {/snippet}
                </Chart.SelectedPoints>
                <Chart.FocusIndicator
                    r={7}
                    data-testid="focus-indicator"
                    class={styles.focusIndicator}
                />
            </Chart.Plot>
            <Chart.LiveRegion
                data-testid="live-region"
                class={styles.live}
                format={formatAnnouncement}
            />
            <Chart.Legend aria-label="Cities" class={styles.legend}>
                {#snippet children(series)}
                    <Chart.LegendItem seriesId={series.id} class={styles.legendItem}>
                        <svg aria-hidden="true" viewBox="0 0 20 8" class={styles.swatch(series.id)}>
                            <line x1={1} x2={19} y1={4} y2={4} class={styles.swatchLine} />
                        </svg>
                        {nameOf(series.id)}
                    </Chart.LegendItem>
                {/snippet}
            </Chart.Legend>
        </div>
        <KeysHelp />
        <DataTable seriesIds={CITY_IDS} seriesName={nameOf} />
    </Chart.Root>
</div>
