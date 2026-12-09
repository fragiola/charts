"use client";

import {
    Chart,
    type ChartDocument,
    type HoverTarget,
    type Tick,
} from "@fragiola/charts-react";
// the worker painter is opt-in, like every painter
import { ChartWorkerCanvas } from "@fragiola/charts-react/worker";
import { useState } from "react";
import { announce } from "../_kit/announce";
import { CLUSTER_IDS, demo } from "../_kit/data";
import { format } from "../_kit/format";
import { styles } from "./styles";

// A million points painted in a worker. The canvas is handed to the worker once
// (`transferControlToOffscreen`), the values go with it, and from then on the main thread sends
// one small message per frame: it keeps the engine, the DOM over the canvas and the keyboard,
// and a long paint never blocks a click. Where a browser has no `OffscreenCanvas` the same
// component paints on the main thread, and the chart is the same.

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

/**
 * Starts the worker of `paint-worker.ts`. The library never starts one: how a worker script is
 * bundled is the app's build tool's, and this `new URL(…, import.meta.url)` form is the one
 * bundlers follow. A stable function: the component calls it once, when the canvas mounts.
 */
const startWorker = () =>
    new Worker(new URL("./paint-worker.ts", import.meta.url), {
        type: "module",
    });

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

export default function ScatterWorker() {
    const [data] = useState(() => demo.clusters(POINTS));
    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                1,000,000 measurements in four regions, painted in a worker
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
                <ChartWorkerCanvas
                    worker={startWorker}
                    className={styles.canvas}
                />
                <Chart.Plot
                    aria-label="A million measurements in the North, East, South and West regions"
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
