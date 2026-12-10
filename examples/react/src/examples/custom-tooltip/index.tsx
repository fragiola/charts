"use client";

import {
    Chart,
    type ChartDocument,
    type ChartTooltipState,
    type HoverTarget,
    type Tick,
} from "@fragiola/charts-react";
import { useState } from "react";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import { styles } from "./styles";

// A tooltip of your own for a whole month. `scope="axis"` hands the content function every
// series' point at the pointer's place (`state.points`), so it can sort them, add a total and
// draw each one's share; the crosshair takes the same scope, so the markers on the lines are the
// rows of the tooltip. The part places the tooltip (above the pointer here, flipping and staying
// inside the plot) and says where it ended in `data-side`. Its title, rows, swatches, names and
// values are the tooltip's parts (`Chart.TooltipTitle`, `Chart.TooltipItem`, ...) rendered as the
// table's own elements with `render`; the words, the order, the shares and the total are this
// file's.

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

const drawLine = () => <Chart.Line className={styles.line} />;

// a band axis' tick value is its category's index
const monthTick = (tick: Tick) => (
    <Chart.AxisTick tick={tick}>
        <text y={20} textAnchor="middle" className={styles.tickLabel}>
            {format.month(tick.value)}
        </text>
    </Chart.AxisTick>
);

const revenueTick = (tick: Tick) => (
    <Chart.AxisTick tick={tick}>
        <text x={-8} dy="0.32em" textAnchor="end" className={styles.tickLabel}>
            {format.number(tick.value)}
        </text>
    </Chart.AxisTick>
);

/** The month once, a row per series from the largest down, each with its share, then the total. */
const tooltipContent = (target: HoverTarget, state: ChartTooltipState) => {
    const total = state.points.reduce((sum, point) => sum + point.y, 0);
    const rows = [...state.points].sort((a, b) => b.y - a.y);
    return (
        <>
            <Chart.TooltipTitle className={styles.tooltipTitle}>
                {format.month(target.index)} 2025
            </Chart.TooltipTitle>
            <table className={styles.tooltipTable}>
                <tbody>
                    {rows.map((point) => (
                        <Chart.TooltipItem
                            key={point.seriesId}
                            point={point}
                            // a row of the table, with the item's `data-series-id` and
                            // `data-target` (the series under the pointer)
                            render={<tr />}
                            className={styles.tooltipRow}
                        >
                            <Chart.TooltipLabel
                                render={<th scope="row" />}
                                className={styles.tooltipName}
                            >
                                <Chart.TooltipMarker
                                    className={styles.swatch(point.seriesId)}
                                />
                                {NAMES[point.seriesId]}
                            </Chart.TooltipLabel>
                            <Chart.TooltipValue
                                render={<td />}
                                className={styles.tooltipValue}
                            >
                                ${format.number(point.y)}k
                            </Chart.TooltipValue>
                            <td className={styles.tooltipShare}>
                                {format.percent(point.y / total)}
                            </td>
                        </Chart.TooltipItem>
                    ))}
                </tbody>
                <tfoot>
                    <tr className={styles.tooltipTotal}>
                        <th scope="row" className={styles.tooltipName}>
                            Total
                        </th>
                        <td className={styles.tooltipValue}>
                            ${format.number(total)}k
                        </td>
                        <td />
                    </tr>
                </tfoot>
            </table>
        </>
    );
};

export default function CustomTooltip() {
    const [{ data, months }] = useState(demo.revenue);
    const [document] = useState(() => documentOf(months));
    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                Revenue by product line in 2025, thousands of dollars
            </figcaption>
            <Chart.Root
                document={document}
                data={data}
                insets={INSETS}
                data-testid="chart"
                className={styles.root}
            >
                <Chart.Plot
                    aria-label="Revenue by month for the Core, Cloud and Support lines in 2025"
                    aria-roledescription="line chart"
                    className={styles.plot}
                >
                    <Chart.Gridlines
                        axisId="revenue"
                        lineClassName={styles.gridline}
                    />
                    <Chart.Series itemClassName={styles.series}>
                        {drawLine}
                    </Chart.Series>
                    <Chart.Axis axisId="month">
                        <Chart.AxisLine className={styles.axisLine} />
                        <Chart.AxisTicks>{monthTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Axis axisId="revenue">
                        <Chart.AxisTicks>{revenueTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    {/* the same scope as the tooltip: a marker per row */}
                    <Chart.Crosshair
                        scope="axis"
                        className={styles.crosshair}
                    />
                    <Chart.FocusIndicator
                        r={6}
                        className={styles.focusIndicator}
                    />
                </Chart.Plot>
                <Chart.Tooltip
                    scope="axis"
                    side="top"
                    offset={16}
                    data-testid="tooltip"
                    className={styles.tooltip}
                >
                    {tooltipContent}
                </Chart.Tooltip>
            </Chart.Root>
        </figure>
    );
}
