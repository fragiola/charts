"use client";

import {
    Chart,
    type ChartDocument,
    type ChartPointDatum,
    type HoverTarget,
    type SeriesDescriptor,
    type Tick,
} from "@fragiola/charts-react";
// the canvas painter is opt-in: an app that draws in SVG never downloads it
import { ChartCanvas } from "@fragiola/charts-react/canvas";
import { useState } from "react";
import { announce } from "../_kit/announce";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import { ResetZoom } from "./reset-zoom";
import { styles } from "./styles";

// A hybrid chart: 20 000 points painted on a canvas, under an SVG layer for what a person reads
// and touches (the axes, the brush, the hovered, selected and focused points) and HTML for the
// tooltip and the legend. The layers stack in document order. Wheel zooms, drag pans, Shift+drag
// brushes, a click selects; the keyboard walks the points as on any chart.

const POINTS = 20_000;

const NAMES: Record<string, string> = {
    north: "North",
    east: "East",
    south: "South",
    west: "West",
};

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "x", dimension: "x", scale: "linear", nice: true },
        { id: "y", dimension: "y", scale: "linear", nice: true },
    ],
    series: Object.keys(NAMES).map((id) => ({
        id,
        kind: "scatter" as const,
        xAxisId: "x",
        yAxisId: "y",
    })),
};

const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

const formatAnnouncement = announce.formatter({
    seriesName: (seriesId) => NAMES[seriesId] ?? seriesId,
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

const selectedPoint = (point: ChartPointDatum) => (
    <Chart.Point
        point={point}
        r={5}
        className={styles.selectedPoint(point.seriesId)}
    />
);

const tooltipContent = (target: HoverTarget) => (
    <>
        <span className={styles.tooltipSeries(target.seriesId)}>
            {NAMES[target.seriesId]}
        </span>
        <span className={styles.tooltipValue}>
            {format.number(target.x)}, {format.number(target.y)}
        </span>
    </>
);

const legendItem = (series: SeriesDescriptor) => (
    <Chart.LegendItem seriesId={series.id} className={styles.legendItem}>
        <span aria-hidden="true" className={styles.swatch(series.id)} />
        {NAMES[series.id]}
    </Chart.LegendItem>
);

export default function ScatterCanvas() {
    const [data] = useState(() => demo.clusters(POINTS));
    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                20,000 measurements in four regions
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
                <ChartCanvas className={styles.canvas} />
                <Chart.Plot
                    aria-label="Measurements in the North, East, South and West regions"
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
                    <Chart.SelectedPoints>{selectedPoint}</Chart.SelectedPoints>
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
                {/* inside the root, where `useChart` finds the model */}
                <div className={styles.actions}>
                    <ResetZoom />
                </div>
            </Chart.Root>
        </figure>
    );
}
