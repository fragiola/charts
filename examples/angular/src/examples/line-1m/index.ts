import { Component } from "@angular/core";
import {
    CHART,
    type ChartDocument,
    type ChartSeriesState,
} from "@fragiola/charts-angular";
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

@Component({
    selector: "app-line-1m",
    imports: [CHART, DrawnPoints],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">Two sensors, one reading a minute: 1,000,000 points</figcaption>
            <div
                chartRoot
                [document]="document"
                [data]="data"
                [insets]="insets"
                data-testid="chart"
                [class]="styles.root"
            >
                <svg
                    chartPlot
                    aria-label="Readings of the North and South sensors, one a minute"
                    aria-roledescription="line chart"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="value" [lineClass]="styles.gridline" />
                    <svg:g chartSeries>
                        <!-- the series' colour, from the line's state -->
                        <svg:path
                            *chartSeriesTemplate
                            chartLine
                            #line="chartLine"
                            [class]="lineClass(line.state())"
                        />
                    </svg:g>
                    <svg:g chartAxis axisId="time">
                        <svg:g *chartAxisTicks="let tick; let axis = axis" [chartAxisTick]="tick">
                            <svg:line y2="5" [class]="styles.tickMark" />
                            <svg:text y="20" text-anchor="middle" [class]="styles.tickLabel">{{ format.tick(tick.value, axis.interval) }}</svg:text>
                        </svg:g>
                    </svg:g>
                    <svg:g chartAxis axisId="value">
                        <svg:g *chartAxisTicks="let tick" [chartAxisTick]="tick">
                            <svg:text x="-8" dy="0.32em" text-anchor="end" [class]="styles.tickLabel">{{ format.number(tick.value) }}</svg:text>
                        </svg:g>
                    </svg:g>
                    <svg:g chartCrosshair #crosshair="chartCrosshair">
                        @if (crosshair.state(); as shown) {
                            <svg:line chartCrosshairLine [class]="styles.crosshairLine" />
                            <svg:circle chartCrosshairMarker [class]="styles.crosshairMarker(shown)" />
                        }
                    </svg:g>
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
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
                        <span [class]="styles.tooltipTime">{{ format.instant(shown.target.x) }}</span>
                        <span [class]="styles.tooltipValue">{{ format.number(shown.target.y) }}</span>
                    }
                </div>
                <div chartLegend role="group" aria-label="Sensors" [class]="styles.legend">
                    <button
                        *chartLegendTemplate="let series"
                        [chartLegendItem]="series.id"
                        [class]="styles.legendItem"
                    >
                        <span aria-hidden="true" [class]="styles.swatch(series.id)"></span>
                        {{ names[series.id] }}
                    </button>
                </div>
                <!-- inside the root, where injectChartView finds the view -->
                <app-drawn-points [total]="total" />
            </div>
        </figure>
    `,
})
export default class LineOneMillion {
    protected readonly styles = styles;
    /** The line's classes: its series' colour, read from its state, and its stroke. */
    protected lineClass(state: ChartSeriesState): string {
        return `${styles.series(state)} ${styles.line}`;
    }
    protected readonly format = format;
    protected readonly names = NAMES;
    protected readonly document = DOCUMENT;
    protected readonly insets = INSETS;
    protected readonly total = POINTS * IDS.length;
    protected readonly data = demo.walks(IDS, POINTS);
}
