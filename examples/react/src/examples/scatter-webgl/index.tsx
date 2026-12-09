"use client";

import {
    Chart,
    type ChartDocument,
    type HoverTarget,
    type Tick,
} from "@fragiola/charts-react";
// the WebGL painter is opt-in, like every painter
import { ChartWebgl } from "@fragiola/charts-react/webgl";
import { useState } from "react";
import { announce } from "../_kit/announce";
import { CLUSTER_IDS, demo } from "../_kit/data";
import { format } from "../_kit/format";
import { styles } from "./styles";

// 300 000 points drawn with WebGL. The values are uploaded to the GPU once; a zoom or a pan step
// changes a few uniforms and uploads nothing, so a frame costs the CPU next to nothing on a
// hardware GPU. The painter is the app's choice, never the library's: on a machine with no GPU
// (a software rasterizer) the canvas painter is the faster one, and swapping them is one line.
// The look comes from the same CSS custom properties as the canvas (token mode), and the DOM over
// it is the same.

const POINTS = 300_000;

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

const xTick = (tick: Tick) => (
    <Chart.AxisTick tick={tick}>
        <line y2={5} className={styles.tickMark} />
        <text y={20} textAnchor="middle" className={styles.tickLabel}>
            {format.number(tick.value)}
        </text>
    </Chart.AxisTick>
);

const yTick = (tick: Tick) => (
    <Chart.AxisTick tick={tick}>
        <text x={-8} dy="0.32em" textAnchor="end" className={styles.tickLabel}>
            {format.number(tick.value)}
        </text>
    </Chart.AxisTick>
);

const tooltipContent = (target: HoverTarget) => (
    <>
        <span className={styles.tooltipSeries(target.seriesId)}>
            {nameOf(target.seriesId)}
        </span>
        <span className={styles.tooltipValue}>
            {format.number(target.x)}, {format.number(target.y)}
        </span>
    </>
);

export default function ScatterWebgl() {
    const [data] = useState(() => demo.clusters(POINTS));
    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                300,000 measurements in four regions, drawn with WebGL
            </figcaption>
            <Chart.Root
                document={DOCUMENT}
                data={data}
                insets={INSETS}
                data-testid="chart"
                className={styles.root}
            >
                <Chart.Layer>
                    <Chart.Gridlines
                        axisId="y"
                        lineClassName={styles.gridline}
                    />
                    <Chart.Gridlines
                        axisId="x"
                        lineClassName={styles.gridline}
                    />
                </Chart.Layer>
                <ChartWebgl className={styles.canvas} />
                <Chart.Plot
                    aria-label="300,000 measurements in the North, East, South and West regions"
                    aria-roledescription="scatter plot"
                    className={styles.plot}
                >
                    <Chart.Axis axisId="x">
                        <Chart.AxisTicks>{xTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Axis axisId="y">
                        <Chart.AxisTicks>{yTick}</Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Crosshair>
                        <Chart.CrosshairMarker
                            r={5}
                            className={styles.crosshairMarker}
                        />
                    </Chart.Crosshair>
                    <Chart.FocusIndicator
                        r={7}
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
                <Chart.LiveRegion
                    className={styles.live}
                    format={formatAnnouncement}
                />
            </Chart.Root>
        </figure>
    );
}
