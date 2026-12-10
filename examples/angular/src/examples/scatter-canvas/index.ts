import { Component } from "@angular/core";
import { CHART, type ChartDocument } from "@fragiola/charts-angular";
// the canvas painter is opt-in: an app that draws in SVG never downloads it
import { ChartCanvas } from "@fragiola/charts-angular/canvas";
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

@Component({
    selector: "app-scatter-canvas",
    imports: [CHART, ChartCanvas, ResetZoom],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">20,000 measurements in four regions</figcaption>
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
                <canvas chartCanvas [class]="styles.canvas"></canvas>
                <svg
                    chartPlot
                    aria-label="Measurements in the North, East, South and West regions"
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
                    <svg:g chartSelectedPoints>
                        <svg:circle
                            *chartSelectedPointsTemplate="let point"
                            [chartPoint]="point"
                            r="5"
                            [class]="styles.selectedPoint(point.seriesId)"
                        />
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
                        <span [class]="styles.tooltipSeries(shown.target.seriesId)">{{ names[shown.target.seriesId] }}</span>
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
                        {{ names[series.id] }}
                    </button>
                </div>
                <div chartLiveRegion [class]="styles.live" [format]="formatAnnouncement"></div>
                <!-- inside the root, where injectChart finds the model -->
                <div [class]="styles.actions">
                    <app-reset-zoom />
                </div>
            </div>
        </figure>
    `,
})
export default class ScatterCanvas {
    protected readonly styles = styles;
    protected readonly format = format;
    protected readonly names = NAMES;
    protected readonly document = DOCUMENT;
    protected readonly insets = INSETS;
    protected readonly formatAnnouncement = formatAnnouncement;
    protected readonly data = demo.clusters(POINTS);
}
