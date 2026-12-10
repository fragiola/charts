import { Component } from "@angular/core";
import { CHART, type ChartDocument } from "@fragiola/charts-angular";
// the WebGL painter is opt-in, like every painter
import { ChartWebgl } from "@fragiola/charts-angular/webgl";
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

@Component({
    selector: "app-scatter-webgl",
    imports: [CHART, ChartWebgl],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">300,000 measurements in four regions, drawn with WebGL</figcaption>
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
                <canvas chartWebgl [class]="styles.canvas"></canvas>
                <svg
                    chartPlot
                    aria-label="300,000 measurements in the North, East, South and West regions"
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
export default class ScatterWebgl {
    protected readonly styles = styles;
    protected readonly format = format;
    protected readonly nameOf = nameOf;
    protected readonly document = DOCUMENT;
    protected readonly insets = INSETS;
    protected readonly formatAnnouncement = formatAnnouncement;
    protected readonly data = demo.clusters(POINTS);
}
