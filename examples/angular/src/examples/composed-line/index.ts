import { Component } from "@angular/core";
import {
    CHART,
    type ChartDocument,
    type ChartSeriesState,
} from "@fragiola/charts-angular";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import { styles } from "./styles";

// Fully composed: nothing here is a default. The document says what there is (two line series on
// a UTC time axis and a linear one), the data store holds their values, and every part is
// replaced by the app's own: the line, each tick's mark and label, the crosshair's line and
// marker, the tooltip's content and the legend's items. The few-lines examples (`basic-line`,
// `time-lines`) are these same parts with no content. Wheel zooms, drag pans, a double click
// resets; the legend hides a series.

const NAMES: Record<string, string> = { solar: "Solar", wind: "Wind" };

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "day", dimension: "x", scale: "time", timeZone: "UTC" },
        { id: "output", dimension: "y", scale: "linear", nice: true },
    ],
    series: [
        { id: "solar", kind: "line", xAxisId: "day", yAxisId: "output" },
        { id: "wind", kind: "line", xAxisId: "day", yAxisId: "output" },
    ],
};

/** The room the axes' labels take around the plot, in pixels. */
const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

@Component({
    selector: "app-composed-line",
    imports: [CHART],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">Daily output in 2025, MWh</figcaption>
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
                    aria-label="Daily output of the solar and wind farms in 2025"
                    aria-roledescription="line chart"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="output" [lineClass]="styles.gridline" />
                    <svg:g chartSeries>
                        <!-- the series' colour, from the line's state -->
                        <svg:path
                            *chartSeriesTemplate
                            chartLine
                            #line="chartLine"
                            [class]="lineClass(line.state())"
                        />
                    </svg:g>
                    <svg:g chartAxis axisId="day">
                        <svg:line chartAxisLine [class]="styles.axisLine" />
                        <svg:g *chartAxisTicks="let tick; let axis = axis" [chartAxisTick]="tick">
                            <svg:line y2="5" [class]="styles.tickMark" />
                            <svg:text y="20" text-anchor="middle" [class]="styles.tickLabel">{{ format.tick(tick.value, axis.interval) }}</svg:text>
                        </svg:g>
                    </svg:g>
                    <svg:g chartAxis axisId="output">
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
                        <span [class]="styles.tooltipDay">{{ format.day(shown.target.x) }}</span>
                        <span [class]="styles.tooltipValue">{{ format.number(shown.target.y) }} MWh</span>
                    }
                </div>
                <div chartLegend role="group" aria-label="Series" [class]="styles.legend">
                    <button
                        *chartLegendTemplate="let series"
                        [chartLegendItem]="series.id"
                        [class]="styles.legendItem"
                    >
                        <span aria-hidden="true" [class]="styles.swatch(series.id)"></span>
                        {{ names[series.id] }}
                    </button>
                </div>
            </div>
        </figure>
    `,
})
export default class ComposedLine {
    protected readonly styles = styles;
    /** The line's classes: its series' colour, read from its state, and its stroke. */
    protected lineClass(state: ChartSeriesState): string {
        return `${styles.series(state)} ${styles.line}`;
    }
    protected readonly format = format;
    protected readonly names = NAMES;
    protected readonly document = DOCUMENT;
    protected readonly insets = INSETS;
    protected readonly data = demo.energy();
}
