"use client";

import {
    type BarRect,
    Chart,
    type ChartDocument,
    type HoverTarget,
    type SeriesDescriptor,
    type Tick,
} from "@fragiola/charts-react";
import { useState } from "react";
import { SegmentedControl } from "#/components/ui/segmented-control";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import { styles } from "./styles";

// Bars on a band axis: the months are its categories, and the axis' `barMode` says whether the
// three series sit side by side or on top of each other. Click a bar to select it (Shift adds),
// click the background to clear; hover and selection reach the bars as `data-*` state.

type BarMode = "grouped" | "stacked";

const NAMES: Record<string, string> = {
    core: "Core",
    cloud: "Cloud",
    support: "Support",
};

function documentOf(
    months: readonly string[],
    barMode: BarMode,
): ChartDocument {
    return {
        version: 1,
        axes: [
            {
                id: "month",
                dimension: "x",
                scale: "band",
                categories: months,
                barMode,
            },
            { id: "revenue", dimension: "y", scale: "linear", nice: true },
        ],
        series: Object.keys(NAMES).map((id) => ({
            id,
            kind: "bar" as const,
            xAxisId: "month",
            yAxisId: "revenue",
        })),
    };
}

const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

const drawBar = (bar: BarRect) => (
    <Chart.Bar bar={bar} className={styles.bar} />
);
const drawBars = () => <Chart.Bars>{drawBar}</Chart.Bars>;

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

const tooltipContent = (target: HoverTarget) => (
    <>
        <span className={styles.tooltipSeries(target.seriesId)}>
            {NAMES[target.seriesId]}
        </span>
        <span className={styles.tooltipValue}>
            {format.month(target.index)}: ${format.number(target.y)}k
        </span>
    </>
);

const legendItem = (series: SeriesDescriptor) => (
    <Chart.LegendItem seriesId={series.id} className={styles.legendItem}>
        <span aria-hidden="true" className={styles.swatch(series.id)} />
        {NAMES[series.id]}
    </Chart.LegendItem>
);

export default function SelectableBars() {
    const [{ data, months }] = useState(demo.revenue);
    const [mode, setMode] = useState<BarMode>("stacked");
    return (
        <figure className={styles.figure}>
            <div className={styles.header}>
                <figcaption className={styles.caption}>
                    Revenue by product line in 2025, thousands of dollars
                </figcaption>
                <SegmentedControl.Root
                    aria-label="Bars"
                    value={mode}
                    onValueChange={(value) => {
                        if (value) setMode(value as BarMode);
                    }}
                >
                    <SegmentedControl.Item value="stacked">
                        Stacked
                    </SegmentedControl.Item>
                    <SegmentedControl.Item value="grouped">
                        Grouped
                    </SegmentedControl.Item>
                </SegmentedControl.Root>
            </div>
            {/* another document is another chart: the key also drops the selection with the mode */}
            <Chart.Root
                key={mode}
                document={documentOf(months, mode)}
                data={data}
                insets={INSETS}
                data-testid="chart"
                data-bar-mode={mode}
                className={styles.root}
            >
                <Chart.Plot
                    aria-label="Revenue by month for the Core, Cloud and Support lines in 2025"
                    aria-roledescription="bar chart"
                    className={styles.plot}
                >
                    <Chart.Gridlines
                        axisId="revenue"
                        lineClassName={styles.gridline}
                    />
                    <Chart.Series itemClassName={styles.series}>
                        {drawBars}
                    </Chart.Series>
                    <Chart.Axis axisId="month">
                        <Chart.AxisLine className={styles.axisLine} />
                        <Chart.AxisTicks>{monthTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Axis axisId="revenue">
                        <Chart.AxisTicks>{revenueTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.FocusIndicator
                        r={6}
                        className={styles.focusIndicator}
                    />
                </Chart.Plot>
                <Chart.Tooltip
                    data-testid="tooltip"
                    align="end"
                    offset={12}
                    className={styles.tooltip}
                >
                    {tooltipContent}
                </Chart.Tooltip>
                <Chart.Legend
                    role="group"
                    aria-label="Product lines"
                    className={styles.legend}
                >
                    {legendItem}
                </Chart.Legend>
            </Chart.Root>
        </figure>
    );
}
