import { Component } from "@angular/core";
import {
    CHART,
    type ChartDocument,
    type ChartSeriesState,
} from "@fragiola/charts-angular";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import { LegendSwitch } from "./legend-switch";
import { NAMES } from "./names";
import { Readout } from "./readout";
import { styles } from "./styles";

// Five ways to make a part yours, on one chart. The value ticks are drawn as pills and the time
// ticks mark the first of each month (an element per tick); the wind line is dashed (a class from
// the part's state signal); the tooltip's element is an `aside` (any element takes the part); the
// legend's switches are your own buttons on `injectChartLegendItem`; and a readout outside the
// plot reads the hover with `injectChartHover`. No part is wrapped and no DOM is queried.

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

/** room for the pills on the start edge, and for two heights of time ticks */
const INSETS = { top: 16, bottom: 36, start: 64, end: 16 };

const DAY_OF_MONTH = new Intl.DateTimeFormat("en", {
    day: "numeric",
    timeZone: "UTC",
});

/** Time ticks: a taller mark and a stronger label on the first of a month. */
const monthStart = (value: number) => DAY_OF_MONTH.format(value) === "1";

@Component({
    selector: "app-custom-render",
    imports: [CHART, LegendSwitch, Readout],
    template: `
        <div
            chartRoot
            [document]="document"
            [data]="data"
            [insets]="insets"
            data-testid="chart"
            [class]="styles.root"
        >
            <div [class]="styles.bar">
                <fieldset aria-label="Series" [class]="styles.legend">
                    <button appLegendSwitch="solar"></button>
                    <button appLegendSwitch="wind"></button>
                </fieldset>
                <output appReadout></output>
            </div>
            <div [class]="styles.frame">
                <svg
                    chartPlot
                    aria-label="Daily output of the solar and wind farms in 2025"
                    aria-roledescription="line chart"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="day" [lineClass]="styles.gridline" />
                    <svg:g chartSeries>
                        <!-- a class from the part's state: which series this line is -->
                        <svg:path
                            *chartSeriesTemplate
                            chartLine
                            #line="chartLine"
                            [class]="lineClass(line.state())"
                        />
                    </svg:g>
                    <svg:g chartAxis axisId="day">
                        <svg:g
                            *chartAxisTicks="let tick; let axis = axis"
                            [chartAxisTick]="tick"
                            [attr.data-month-start]="monthStart(tick.value) ? '' : null"
                            [class]="styles.dayTick"
                        >
                            <svg:line [attr.y2]="monthStart(tick.value) ? 10 : 5" [class]="styles.tickMark" />
                            <svg:text
                                [attr.y]="monthStart(tick.value) ? 26 : 21"
                                text-anchor="middle"
                                [class]="styles.dayLabel"
                            >{{ format.tick(tick.value, axis.interval) }}</svg:text>
                        </svg:g>
                    </svg:g>
                    <svg:g chartAxis axisId="output">
                        <!-- value ticks as pills on the start edge: any SVG goes inside a tick -->
                        <svg:g *chartAxisTicks="let tick" [chartAxisTick]="tick">
                            <svg:rect x="-56" y="-9" width="48" height="18" rx="9" [class]="styles.pill" />
                            <svg:text x="-32" dy="0.32em" text-anchor="middle" [class]="styles.pillLabel">{{ format.number(tick.value) }}</svg:text>
                        </svg:g>
                    </svg:g>
                    <svg:g chartCrosshair #crosshair="chartCrosshair">
                        @if (crosshair.state(); as shown) {
                            <svg:line chartCrosshairLine [class]="styles.crosshairLine" />
                            <svg:line chartCrosshairLine dimension="y" [class]="styles.crosshairLine" />
                            <svg:circle chartCrosshairMarker [class]="styles.crosshairMarker(shown)" />
                        }
                    </svg:g>
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
                </svg>
                <!-- the tooltip's element is yours: the part goes on an element of your choice -->
                <aside
                    chartTooltip
                    #tooltip="chartTooltip"
                    data-testid="tooltip"
                    side="top"
                    offset="14"
                    [class]="styles.tooltip"
                >
                    @if (tooltip.state(); as shown) {
                        <strong [class]="styles.tooltipSeries">{{ names[shown.target.seriesId] }}</strong>
                        <span [class]="styles.tooltipValue">{{ format.number(shown.target.y) }} MWh</span>
                    }
                </aside>
            </div>
        </div>
    `,
})
export default class CustomRender {
    protected readonly styles = styles;
    /** The line's classes: its series' colour and its stroke, read from its state. */
    protected lineClass(state: ChartSeriesState): string {
        return `${styles.series(state)} ${styles.line(state)}`;
    }
    protected readonly format = format;
    protected readonly names = NAMES;
    protected readonly document = DOCUMENT;
    protected readonly insets = INSETS;
    protected readonly monthStart = monthStart;
    protected readonly data = demo.energy();
}
