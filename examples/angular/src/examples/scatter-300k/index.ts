import { Component } from "@angular/core";
import { CHART, type ChartDocument } from "@fragiola/charts-angular";
// the canvas painter is opt-in: an app that draws in SVG never downloads it
import { ChartCanvas } from "@fragiola/charts-angular/canvas";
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

@Component({
    selector: "app-scatter-300k",
    imports: [CHART, ChartCanvas, BrushSummary],
    template: `
        <div
            chartRoot
            [document]="document"
            [data]="data"
            [insets]="insets"
            [brushAxisIds]="brushAxes"
            data-testid="chart"
            [class]="styles.root"
        >
            <div [class]="styles.frame">
                <svg chartLayer>
                    <svg:g chartGridlines axisId="y" [lineClass]="styles.gridline" />
                    <svg:g chartGridlines axisId="x" [lineClass]="styles.gridline" />
                </svg>
                <canvas chartCanvas [class]="styles.canvas"></canvas>
                <svg
                    chartPlot
                    aria-label="300,000 measurements in the North, East, South and West regions"
                    aria-roledescription="scatter plot"
                    [class]="styles.plot"
                >
                    <svg:rect chartBrush [class]="styles.brush" />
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
                <div chartLegend role="group" aria-label="Regions" [class]="styles.legend">
                    <button
                        *chartLegendTemplate="let series"
                        [chartLegendItem]="series.id"
                        [class]="styles.legendItem"
                    >
                        <span aria-hidden="true" [class]="styles.swatch(series.id)"></span>
                        {{ nameOf(series.id) }}
                    </button>
                </div>
                <div chartLiveRegion [class]="styles.live" [format]="formatAnnouncement"></div>
            </div>
            <!-- inside the root, where injectChart finds the model and the data -->
            <app-brush-summary [nameOf]="nameOf" />
        </div>
    `,
})
export default class Scatter300k {
    protected readonly styles = styles;
    protected readonly format = format;
    protected readonly nameOf = nameOf;
    protected readonly brushAxes = BRUSH_AXES;
    protected readonly document = DOCUMENT;
    protected readonly insets = INSETS;
    protected readonly formatAnnouncement = formatAnnouncement;
    protected readonly data = demo.clusters(POINTS);
}
