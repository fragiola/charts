"use client";

import {
    Chart,
    type ChartDocument,
    type HoverTarget,
    type SeriesDescriptor,
    type Tick,
} from "@fragiola/charts-react";
// the canvas painter is opt-in: an app that draws in SVG never downloads it
import { ChartCanvas } from "@fragiola/charts-react/canvas";
import { useState } from "react";
import { announce } from "../_kit/announce";
import { CLUSTER_IDS, demo } from "../_kit/data";
import { format } from "../_kit/format";
import { BrushSummary } from "./brush-summary";
import { styles } from "./styles";

// 300 000 points on a canvas. Where points are denser than the plot's pixels the painter counts
// them per pixel and blends each pixel once, so a frame costs the plot's size, not the data's;
// a zoom or pan step moves the picture and repaints when the gesture rests. One spatial index
// answers the hover in any of the 300 000. The brush is a rectangle here (`brushAxisIds` names
// an x and a y axis): Shift + drag marks a region, and the app counts what it holds
// (`pointsInBrush`) and offers to zoom to it.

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

const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };
/** a stable array: the brush ranges over both axes, so it is a rectangle */
const BRUSH_AXES = ["x", "y"] as const;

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

const legendItem = (series: SeriesDescriptor) => (
    <Chart.LegendItem seriesId={series.id} className={styles.legendItem}>
        <span aria-hidden="true" className={styles.swatch(series.id)} />
        {nameOf(series.id)}
    </Chart.LegendItem>
);

export default function Scatter300k() {
    const [data] = useState(() => demo.clusters(POINTS));
    return (
        <Chart.Root
            document={DOCUMENT}
            data={data}
            insets={INSETS}
            brushAxisIds={BRUSH_AXES}
            data-testid="chart"
            className={styles.root}
        >
            <div className={styles.frame}>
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
                <ChartCanvas className={styles.canvas} />
                <Chart.Plot
                    aria-label="300,000 measurements in the North, East, South and West regions"
                    aria-roledescription="scatter plot"
                    className={styles.plot}
                >
                    <Chart.Brush className={styles.brush} />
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
                <Chart.Legend
                    role="group"
                    aria-label="Regions"
                    className={styles.legend}
                >
                    {legendItem}
                </Chart.Legend>
                <Chart.LiveRegion
                    className={styles.live}
                    format={formatAnnouncement}
                />
            </div>
            {/* inside the root, where `useChart` finds the model and the data */}
            <BrushSummary nameOf={nameOf} />
        </Chart.Root>
    );
}
