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
import { DrawnPoints } from "./drawn-points";
import { styles } from "./styles";

// A million points in SVG, with no canvas. The two series hold 500 000 values each in typed
// arrays; the engine downsamples what is in view to about what the plot's pixels can show (the
// lowest and the highest point of each pixel column), so each line is one `path` of a few
// thousand points whatever the zoom. Zoom in far enough and every point is drawn. The hover
// still finds the real nearest point, and the keyboard walks every one of them.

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

const drawLine = () => <Chart.Line className={styles.line} />;

const timeTick = (tick: Tick, axis: ChartAxisState) => (
    <Chart.AxisTick tick={tick}>
        <line y2={5} className={styles.tickMark} />
        <text y={20} textAnchor="middle" className={styles.tickLabel}>
            {format.tick(tick.value, axis.interval)}
        </text>
    </Chart.AxisTick>
);

const valueTick = (tick: Tick) => (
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
        <span className={styles.tooltipTime}>{format.instant(target.x)}</span>
        <span className={styles.tooltipValue}>{format.number(target.y)}</span>
    </>
);

const legendItem = (series: SeriesDescriptor) => (
    <Chart.LegendItem seriesId={series.id} className={styles.legendItem}>
        <span aria-hidden="true" className={styles.swatch(series.id)} />
        {NAMES[series.id]}
    </Chart.LegendItem>
);

export default function LineOneMillion() {
    const [data] = useState(() => demo.walks(IDS, POINTS));
    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                Two sensors, one reading a minute: 1,000,000 points
            </figcaption>
            <Chart.Root
                document={DOCUMENT}
                data={data}
                insets={INSETS}
                data-testid="chart"
                className={styles.root}
            >
                <Chart.Plot
                    aria-label="Readings of the North and South sensors, one a minute"
                    aria-roledescription="line chart"
                    className={styles.plot}
                >
                    <Chart.Gridlines
                        axisId="value"
                        lineClassName={styles.gridline}
                    />
                    <Chart.Series itemClassName={styles.series}>
                        {drawLine}
                    </Chart.Series>
                    <Chart.Axis axisId="time">
                        <Chart.AxisTicks>{timeTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Axis axisId="value">
                        <Chart.AxisTicks>{valueTick}</Chart.AxisTicks>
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
                    aria-label="Sensors"
                    className={styles.legend}
                >
                    {legendItem}
                </Chart.Legend>
                {/* inside the root, where `useChartView` finds the view */}
                <DrawnPoints total={POINTS * IDS.length} />
            </Chart.Root>
        </figure>
    );
}
