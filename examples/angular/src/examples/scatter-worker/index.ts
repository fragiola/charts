import { Component } from "@angular/core";
import { CHART, type ChartDocument } from "@fragiola/charts-angular";
// the worker painter is opt-in, like every painter
import { ChartWorkerCanvas } from "@fragiola/charts-angular/worker";
import { announce } from "../_kit/announce";
import { CLUSTER_IDS, demo } from "../_kit/data";
import { format } from "../_kit/format";
import { styles } from "./styles";

// A million points painted in a worker. The canvas is handed to the worker once
// (`transferControlToOffscreen`), the values go with it, and from then on the main thread sends
// one small message per frame: it keeps the engine, the DOM over the canvas and the keyboard,
// and a long paint never blocks a click. Where a browser has no `OffscreenCanvas` the same
// directive paints on the main thread, and the chart is the same.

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
 * bundlers follow. A stable function: the directive calls it once, when the canvas mounts.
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

@Component({
    selector: "app-scatter-worker",
    imports: [CHART, ChartWorkerCanvas],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">1,000,000 measurements in four regions, painted in a worker</figcaption>
            <div
                chartRoot
                [document]="document"
                [data]="data"
                [insets]="insets"
                data-testid="chart"
                [class]="styles.root"
            >
                <svg chartLayer>
                    <svg:g chartGridlines axisId="y" [lineClass]="styles.gridline" />
                    <svg:g chartGridlines axisId="x" [lineClass]="styles.gridline" />
                </svg>
                <canvas *chartWorkerCanvas="startWorker" [class]="styles.canvas"></canvas>
                <svg
                    chartPlot
                    aria-label="A million measurements in the North, East, South and West regions"
                    aria-roledescription="scatter plot"
                    [class]="styles.plot"
                >
                    <svg:g chartAxis axisId="x">
                        <svg:g *chartAxisTicks="let tick" [chartAxisTick]="tick">
                            <svg:line y2="5" [class]="styles.tickMark" />
                            <svg:text y="20" text-anchor="middle" [class]="styles.tickLabel">{{ format.number(tick.value) }}</svg:text>
                        </svg:g>
                    </svg:g>
                    <svg:g chartAxis axisId="y">
                        <svg:g *chartAxisTicks="let tick" [chartAxisTick]="tick">
                            <svg:text x="-8" dy="0.32em" text-anchor="end" [class]="styles.tickLabel">{{ format.number(tick.value) }}</svg:text>
                        </svg:g>
                    </svg:g>
                    <svg:g chartCrosshair>
                        <svg:circle chartCrosshairMarker r="5" [class]="styles.crosshairMarker" />
                    </svg:g>
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator r="7" [class]="styles.focusIndicator" />
                </svg>
                <div
                    chartTooltip
                    #tooltip="chartTooltip"
                    data-testid="tooltip"
                    offset="12"
                    [class]="styles.tooltip"
                >
                    @if (tooltip.state(); as shown) {
                        <span [class]="styles.tooltipSeries(shown.target.seriesId)">{{ nameOf(shown.target.seriesId) }}</span>
                        <span [class]="styles.tooltipValue">{{ format.number(shown.target.x) }}, {{ format.number(shown.target.y) }}</span>
                    }
                </div>
                <div chartLiveRegion [class]="styles.live" [format]="formatAnnouncement"></div>
            </div>
        </figure>
    `,
})
export default class ScatterWorker {
    protected readonly startWorker = startWorker;
    protected readonly styles = styles;
    protected readonly format = format;
    protected readonly nameOf = nameOf;
    protected readonly document = DOCUMENT;
    protected readonly insets = INSETS;
    protected readonly formatAnnouncement = formatAnnouncement;
    protected readonly data = demo.clusters(POINTS);
}
