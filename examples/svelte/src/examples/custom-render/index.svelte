<script lang="ts">
    import { Chart, type ChartDocument } from "@fragiola/charts-svelte";
    import { demo } from "../_kit/data";
    import { format } from "../_kit/format";
    import LegendSwitch from "./legend-switch.svelte";
    import { NAMES } from "./names";
    import Readout from "./readout.svelte";
    import { styles } from "./styles";

    // Five ways to make a part yours, on one chart. The value ticks are drawn as pills and the
    // time ticks mark the first of each month (a `children` snippet per tick); the wind line is
    // dashed (a `class` that is a function of the part's state); the tooltip's element is an
    // `aside` (the `render` snippet); the legend's switches are your own buttons on the
    // `useChartLegendItem` rune; and a readout outside the plot reads the hover with
    // `useChartHover`. No part is wrapped and no DOM is queried.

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

    /** room for the pills on the start edge, and for two heights of time ticks */
    const INSETS = { top: 16, bottom: 36, start: 64, end: 16 };

    const DAY_OF_MONTH = new Intl.DateTimeFormat("en", {
        day: "numeric",
        timeZone: "UTC",
    });

    /** Time ticks: a taller mark and a stronger label on the first of a month. */
    const monthStart = (value: number) => DAY_OF_MONTH.format(value) === "1";

    const data = demo.energy();
</script>

<Chart.Root document={DOCUMENT} {data} insets={INSETS} data-testid="chart" class={styles.root}>
    <div class={styles.bar}>
        <fieldset aria-label="Series" class={styles.legend}>
            <LegendSwitch seriesId="solar" />
            <LegendSwitch seriesId="wind" />
        </fieldset>
        <Readout />
    </div>
    <div class={styles.frame}>
        <Chart.Plot
            aria-label="Daily output of the solar and wind farms in 2025"
            aria-roledescription="line chart"
            class={styles.plot}
        >
            <Chart.Gridlines axisId="day" lineClass={styles.gridline} />
            <Chart.Series itemClass={styles.series}>
                {#snippet children()}
                    <!-- a class from the part's state: which series this line is -->
                    <Chart.Line class={styles.line} />
                {/snippet}
            </Chart.Series>
            <Chart.Axis axisId="day">
                <Chart.AxisTicks>
                    {#snippet children(tick, axis)}
                        <Chart.AxisTick
                            {tick}
                            data-month-start={monthStart(tick.value) ? "" : undefined}
                            class={styles.dayTick}
                        >
                            <line y2={monthStart(tick.value) ? 10 : 5} class={styles.tickMark} />
                            <text
                                y={monthStart(tick.value) ? 26 : 21}
                                text-anchor="middle"
                                class={styles.dayLabel}
                            >
                                {format.tick(tick.value, axis.interval)}
                            </text>
                        </Chart.AxisTick>
                    {/snippet}
                </Chart.AxisTicks>
            </Chart.Axis>
            <Chart.Axis axisId="output">
                <!-- value ticks as pills on the start edge: any SVG goes inside a tick -->
                <Chart.AxisTicks>
                    {#snippet children(tick)}
                        <Chart.AxisTick {tick}>
                            <rect x={-56} y={-9} width={48} height={18} rx={9} class={styles.pill} />
                            <text x={-32} dy="0.32em" text-anchor="middle" class={styles.pillLabel}>
                                {format.number(tick.value)}
                            </text>
                        </Chart.AxisTick>
                    {/snippet}
                </Chart.AxisTicks>
            </Chart.Axis>
            <Chart.Crosshair>
                <Chart.CrosshairLine class={styles.crosshairLine} />
                <Chart.CrosshairLine dimension="y" class={styles.crosshairLine} />
                <Chart.CrosshairMarker class={styles.crosshairMarker} />
            </Chart.Crosshair>
            <Chart.FocusIndicator r={6} class={styles.focusIndicator} />
        </Chart.Plot>
        <!-- the tooltip's element replaced: the part's props go on an element of your choice -->
        <Chart.Tooltip data-testid="tooltip" side="top" offset={14} class={styles.tooltip}>
            {#snippet render({ props, children })}
                <aside {...props}>{@render children()}</aside>
            {/snippet}
            {#snippet children(target)}
                <strong class={styles.tooltipSeries}>{NAMES[target.seriesId]}</strong>
                <span class={styles.tooltipValue}>{format.number(target.y)} MWh</span>
            {/snippet}
        </Chart.Tooltip>
    </div>
</Chart.Root>
