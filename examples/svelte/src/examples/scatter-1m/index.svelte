<script lang="ts">
    import { Chart, type ChartDocument } from "@fragiola/charts-svelte";
    // the canvas painter is opt-in: an app that draws in SVG never downloads it
    import { ChartCanvas } from "@fragiola/charts-svelte/canvas";
    import { announce } from "../_kit/announce";
    import { CLUSTER_IDS, demo } from "../_kit/data";
    import { format } from "../_kit/format";
    import { styles } from "./styles";

    // A million points on a canvas, on the main thread. The store keeps the values as typed
    // arrays and hands them to the painter as they are; the painter counts the points per pixel,
    // so the frame costs the plot's size, and while a gesture runs it moves the last picture and
    // repaints when the gesture rests. Everything a person reads or touches is still the DOM over
    // the canvas: the axes, the hovered point, the tooltip, the keyboard's focus and its
    // announcements.

    const POINTS = 1_000_000;

    const NAMES: Record<string, string> = {
        north: "North",
        east: "East",
        south: "South",
        west: "West",
    };
    const nameOf = (seriesId: string) => NAMES[seriesId] ?? seriesId;

    const DOCUMENT: ChartDocument = {
        version: 1,
        axes: [
            { id: "x", dimension: "x", scale: "linear", nice: true },
            { id: "y", dimension: "y", scale: "linear", nice: true },
        ],
        series: CLUSTER_IDS.map((id) => ({
            id,
            kind: "scatter" as const,
            xAxisId: "x",
            yAxisId: "y",
        })),
    };

    const INSETS = { top: 16, bottom: 32, start: 48, end: 16 };

    const formatAnnouncement = announce.formatter({
        seriesName: nameOf,
        x: format.number,
        y: format.number,
    });

    const data = demo.clusters(POINTS);
</script>

<figure class={styles.figure}>
    <figcaption class={styles.caption}>1,000,000 measurements in four regions, on a canvas</figcaption>
    <Chart.Root document={DOCUMENT} {data} insets={INSETS} data-testid="chart" class={styles.root}>
        <Chart.Layer>
            <Chart.Gridlines axisId="y" lineClass={styles.gridline} />
            <Chart.Gridlines axisId="x" lineClass={styles.gridline} />
        </Chart.Layer>
        <ChartCanvas class={styles.canvas} />
        <Chart.Plot
            aria-label="A million measurements in the North, East, South and West regions"
            aria-roledescription="scatter plot"
            class={styles.plot}
        >
            <Chart.Axis axisId="x">
                <Chart.AxisTicks>
                    {#snippet children(tick)}
                        <Chart.AxisTick {tick}>
                            <line y2={5} class={styles.tickMark} />
                            <text y={20} text-anchor="middle" class={styles.tickLabel}>
                                {format.number(tick.value)}
                            </text>
                        </Chart.AxisTick>
                    {/snippet}
                </Chart.AxisTicks>
            </Chart.Axis>
            <Chart.Axis axisId="y">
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
                <Chart.CrosshairMarker r={5} class={styles.crosshairMarker} />
            </Chart.Crosshair>
            <Chart.FocusIndicator r={7} class={styles.focusIndicator} />
        </Chart.Plot>
        <Chart.Tooltip data-testid="tooltip" offset={12} class={styles.tooltip}>
            {#snippet children(target)}
                <span class={styles.tooltipSeries(target.seriesId)}>{nameOf(target.seriesId)}</span>
                <span class={styles.tooltipValue}>
                    {format.number(target.x)}, {format.number(target.y)}
                </span>
            {/snippet}
        </Chart.Tooltip>
        <Chart.LiveRegion class={styles.live} format={formatAnnouncement} />
    </Chart.Root>
</figure>
