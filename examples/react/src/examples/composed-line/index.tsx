"use client";

import {
    Chart,
    type ChartAxisState,
    type ChartDocument,
    type HoverTarget,
    type SeriesDescriptor,
    type Tick,
} from "@fragiola/charts-react";
import { useState } from "react";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import { styles } from "./styles";

// Fully composed: nothing here is a default. The document says what there is (two line series on
// a UTC time axis and a linear one), the data store holds their values, and every part is
// replaced by the app's own: the line, each tick's mark and label, the crosshair's line and
// marker, the tooltip's content and the legend's items. The few-lines examples (`basic-line`,
// `time-lines`) are these same parts with no children. Wheel zooms, drag pans, a double click
// resets; the legend hides a series.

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

// Renderers live outside the component: a stable function re-renders only what changed.
const drawLine = () => <Chart.Line className={styles.line} />;

const dayTick = (tick: Tick, axis: ChartAxisState) => (
    <Chart.AxisTick tick={tick}>
        <line y2={5} className={styles.tickMark} />
        <text y={20} textAnchor="middle" className={styles.tickLabel}>
            {format.tick(tick.value, axis.interval)}
        </text>
    </Chart.AxisTick>
);

const outputTick = (tick: Tick) => (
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
        <span className={styles.tooltipDay}>{format.day(target.x)}</span>
        <span className={styles.tooltipValue}>
            {format.number(target.y)} MWh
        </span>
    </>
);

const legendItem = (series: SeriesDescriptor) => (
    <Chart.LegendItem seriesId={series.id} className={styles.legendItem}>
        <span aria-hidden="true" className={styles.swatch(series.id)} />
        {NAMES[series.id]}
    </Chart.LegendItem>
);

export default function ComposedLine() {
    const [data] = useState(demo.energy);
    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                Daily output in 2025, MWh
            </figcaption>
            <Chart.Root
                document={DOCUMENT}
                data={data}
                insets={INSETS}
                data-testid="chart"
                className={styles.root}
            >
                <Chart.Plot
                    aria-label="Daily output of the solar and wind farms in 2025"
                    aria-roledescription="line chart"
                    className={styles.plot}
                >
                    <Chart.Gridlines
                        axisId="output"
                        lineClassName={styles.gridline}
                    />
                    <Chart.Series itemClassName={styles.series}>
                        {drawLine}
                    </Chart.Series>
                    <Chart.Axis axisId="day">
                        <Chart.AxisLine className={styles.axisLine} />
                        <Chart.AxisTicks>{dayTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Axis axisId="output">
                        <Chart.AxisTicks>{outputTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Crosshair>
                        <Chart.CrosshairLine className={styles.crosshairLine} />
                        <Chart.CrosshairMarker
                            className={styles.crosshairMarker}
                        />
                    </Chart.Crosshair>
                    <Chart.FocusIndicator
                        r={6}
                        className={styles.focusIndicator}
                    />
                </Chart.Plot>
                <Chart.Tooltip
                    data-testid="tooltip"
                    offset={12}
                    className={styles.tooltip}
                >
                    {tooltipContent}
                </Chart.Tooltip>
                <Chart.Legend
                    role="group"
                    aria-label="Series"
                    className={styles.legend}
                >
                    {legendItem}
                </Chart.Legend>
            </Chart.Root>
        </figure>
    );
}
