<script lang="ts">
    import { Chart, type ChartDocument, type HoverTarget } from "@fragiola/charts-svelte";
    import { demo } from "../_kit/data";
    import { format } from "../_kit/format";
    import { styles } from "./styles";

    // A tooltip of your own for a whole month. `scope="axis"` hands the tooltip's `children`
    // snippet every series' point at the pointer's place (`points`), so it can sort them, add a
    // total and draw each one's share; the crosshair takes the same scope, so the markers on the
    // lines are the rows of the tooltip. The part places the tooltip (above the pointer here,
    // flipping and staying inside the plot) and says where it ended in `data-side`. Its title,
    // rows, swatches, names and values are the tooltip's parts (`Chart.TooltipTitle`,
    // `Chart.TooltipItem`, ...) rendered as the table's own elements with `render`; the words, the
    // order, the shares and the total are this file's.

    const NAMES: Record<string, string> = {
        core: "Core",
        cloud: "Cloud",
        support: "Support",
    };

    function documentOf(months: readonly string[]): ChartDocument {
        return {
            version: 1,
            axes: [
                { id: "month", dimension: "x", scale: "band", categories: months },
                { id: "revenue", dimension: "y", scale: "linear", nice: true },
            ],
            series: Object.keys(NAMES).map((id) => ({
                id,
                kind: "line" as const,
                xAxisId: "month",
                yAxisId: "revenue",
            })),
        };
    }

    const INSETS = { top: 16, bottom: 32, start: 48, end: 16 };

    const { data, months } = demo.revenue();
    const document = documentOf(months);

    /** The month's points from the largest down, and their total. */
    const sorted = (points: readonly HoverTarget[]) => [...points].sort((a, b) => b.y - a.y);
    const totalOf = (points: readonly HoverTarget[]) =>
        points.reduce((sum, point) => sum + point.y, 0);
</script>

<figure class={styles.figure}>
    <figcaption class={styles.caption}>
        Revenue by product line in 2025, thousands of dollars
    </figcaption>
    <Chart.Root {document} {data} insets={INSETS} data-testid="chart" class={styles.root}>
        <Chart.Plot
            aria-label="Revenue by month for the Core, Cloud and Support lines in 2025"
            aria-roledescription="line chart"
            class={styles.plot}
        >
            <Chart.Gridlines axisId="revenue" lineClass={styles.gridline} />
            <!-- the series' colour, from the part's state -->
            <Chart.Series itemClass={styles.series}>
                {#snippet children()}
                    <Chart.Line class={styles.line} />
                {/snippet}
            </Chart.Series>
            <Chart.Axis axisId="month">
                <Chart.AxisLine class={styles.axisLine} />
                <!-- a band axis' tick value is its category's index -->
                <Chart.AxisTicks>
                    {#snippet children(tick)}
                        <Chart.AxisTick {tick}>
                            <text y={20} text-anchor="middle" class={styles.tickLabel}>
                                {format.month(tick.value)}
                            </text>
                        </Chart.AxisTick>
                    {/snippet}
                </Chart.AxisTicks>
            </Chart.Axis>
            <Chart.Axis axisId="revenue">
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
            <!-- the same scope as the tooltip: a marker per row -->
            <Chart.Crosshair scope="axis" class={styles.crosshair} />
            <Chart.FocusIndicator r={6} class={styles.focusIndicator} />
        </Chart.Plot>
        <!-- the month once, a row per series from the largest down, each with its share, then the total -->
        <Chart.Tooltip
            scope="axis"
            side="top"
            offset={16}
            data-testid="tooltip"
            class={styles.tooltip}
        >
            {#snippet children(target, { points })}
                {@const total = totalOf(points)}
                <Chart.TooltipTitle class={styles.tooltipTitle}>
                    {format.month(target.index)} 2025
                </Chart.TooltipTitle>
                <table class={styles.tooltipTable}>
                    <tbody>
                        {#each sorted(points) as point (point.seriesId)}
                            <!-- a row of the table, with the item's `data-series-id` and
                                 `data-target` (the series under the pointer) -->
                            <Chart.TooltipItem {point} class={styles.tooltipRow}>
                                {#snippet render({ props, children })}
                                    <tr {...props}>{@render children()}</tr>
                                {/snippet}
                                <Chart.TooltipLabel class={styles.tooltipName}>
                                    {#snippet render({ props, children })}
                                        <th scope="row" {...props}>{@render children()}</th>
                                    {/snippet}
                                    <Chart.TooltipMarker class={styles.swatch(point.seriesId)} />
                                    {NAMES[point.seriesId]}
                                </Chart.TooltipLabel>
                                <Chart.TooltipValue class={styles.tooltipValue}>
                                    {#snippet render({ props, children })}
                                        <td {...props}>{@render children()}</td>
                                    {/snippet}
                                    ${format.number(point.y)}k
                                </Chart.TooltipValue>
                                <td class={styles.tooltipShare}>
                                    {format.percent(point.y / total)}
                                </td>
                            </Chart.TooltipItem>
                        {/each}
                    </tbody>
                    <tfoot>
                        <tr class={styles.tooltipTotal}>
                            <th scope="row" class={styles.tooltipName}>Total</th>
                            <td class={styles.tooltipValue}>${format.number(total)}k</td>
                            <td></td>
                        </tr>
                    </tfoot>
                </table>
            {/snippet}
        </Chart.Tooltip>
    </Chart.Root>
</figure>
