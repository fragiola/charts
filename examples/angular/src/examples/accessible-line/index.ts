import { Component } from "@angular/core";
import {
    CHART,
    type ChartDocument,
    type ChartSeriesState,
} from "@fragiola/charts-angular";
import { announce } from "../_kit/announce";
import { CITY_IDS, demo } from "../_kit/data";
import { format } from "../_kit/format";
import { DataSummary } from "./data-summary";
import { DataTable } from "./data-table";
import { KeysHelp } from "./keys-help";
import { styles } from "./styles";

// A chart for the keyboard and for a screen reader. The plot is one tab stop, and the focus has
// three levels: the chart, a series, a point. An arrow enters the series and walks them, Enter
// opens one and walks its points, Up and Down change series at the same place, Escape goes back
// up, + and - zoom, Enter on a point selects it, ? says the keys. The library gives the behaviour
// and data: typed records of what happened, and the chart's summary as counts and extents. The
// name, the summary's sentences, every announced sentence, the keys' help and the table's words
// are this file's (and `_kit/announce.ts`'s).

const NAMES: Record<string, string> = { lisbon: "Lisbon", porto: "Porto" };
const nameOf = (seriesId: string) => NAMES[seriesId] ?? seriesId;

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "day", dimension: "x", scale: "time", timeZone: "UTC" },
        { id: "temperature", dimension: "y", scale: "linear", nice: true },
    ],
    series: CITY_IDS.map((id) => ({
        id,
        kind: "line" as const,
        xAxisId: "day",
        yAxisId: "temperature",
    })),
};

const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

/** The live region's sentences: the records are the library's, the words are yours. */
const formatAnnouncement = announce.formatter({
    seriesName: nameOf,
    x: format.day,
    y: (value) => `${format.number(value)} degrees`,
});

/** A unique id per instance, for `aria-describedby`. */
let instances = 0;

@Component({
    selector: "app-accessible-line",
    imports: [CHART, DataSummary, DataTable, KeysHelp],
    template: `
        <div [class]="styles.layout">
            <p [id]="summaryId" [class]="styles.summary">Daily mean temperature in Lisbon and Porto through 2025, 365 days each. Both peak in late July; Lisbon stays about two degrees warmer.</p>
            <div
                chartRoot
                [document]="document"
                [data]="data"
                [insets]="insets"
                [class]="styles.chart"
            >
                <app-data-summary [id]="factsId" />
                <div data-testid="chart" [class]="styles.frame">
                    <svg
                        chartPlot
                        aria-label="Daily mean temperature, Lisbon and Porto, 2025"
                        aria-roledescription="line chart"
                        [attr.aria-describedby]="summaryId + ' ' + factsId"
                        [class]="styles.plot"
                    >
                        <svg:g chartGridlines axisId="temperature" [lineClass]="styles.gridline" />
                        <svg:g chartSeries>
                            <!-- the series' colour, from the line's state -->
                            <svg:path
                                *chartSeriesTemplate
                                chartLine
                                #line="chartLine"
                                [class]="lineClass(line.state())"
                            />
                        </svg:g>
                        <svg:rect chartBrush [class]="styles.brush" />
                        <svg:g chartAxis axisId="day">
                            <svg:g *chartAxisTicks="let tick; let axis = axis" [chartAxisTick]="tick">
                                <svg:line y2="5" [class]="styles.tickMark" />
                                <svg:text y="20" text-anchor="middle" [class]="styles.tickLabel">{{ format.tick(tick.value, axis.interval) }}</svg:text>
                            </svg:g>
                        </svg:g>
                        <svg:g chartAxis axisId="temperature">
                            <svg:g *chartAxisTicks="let tick" [chartAxisTick]="tick">
                                <svg:text x="-8" dy="0.32em" text-anchor="end" [class]="styles.tickLabel">{{ format.number(tick.value) }}°</svg:text>
                            </svg:g>
                        </svg:g>
                        <svg:g chartSelectedPoints>
                            <svg:circle
                                *chartSelectedPointsTemplate="let point"
                                [chartPoint]="point"
                                [class]="styles.selectedPoint(point.seriesId)"
                            />
                        </svg:g>
                        <!-- one part, two elements: the series level's box and the point level's circle -->
                        <svg:rect
                            chartFocusIndicator
                            data-testid="focus-indicator"
                            [class]="styles.focusIndicator"
                        />
                        <svg:circle
                            chartFocusIndicator
                            r="7"
                            data-testid="focus-indicator"
                            [class]="styles.focusIndicator"
                        />
                    </svg>
                    <div
                        chartLiveRegion
                        data-testid="live-region"
                        [class]="styles.live"
                        [format]="formatAnnouncement"
                    ></div>
                    <div chartLegend aria-label="Cities" [class]="styles.legend">
                        <button
                            *chartLegendTemplate="let series"
                            [chartLegendItem]="series.id"
                            [class]="styles.legendItem"
                        >
                            <svg aria-hidden="true" viewBox="0 0 20 8" [class]="styles.swatch(series.id)">
                                <svg:line x1="1" x2="19" y1="4" y2="4" [class]="styles.swatchLine" />
                            </svg>{{ nameOf(series.id) }}
                        </button>
                    </div>
                </div>
                <app-keys-help />
                <app-data-table [seriesIds]="cityIds" [seriesName]="nameOf" />
            </div>
        </div>
    `,
})
export default class AccessibleLine {
    protected readonly styles = styles;
    /** The line's classes: its series' colour, read from its state, and its stroke. */
    protected lineClass(state: ChartSeriesState): string {
        return `${styles.series(state)} ${styles.line}`;
    }
    protected readonly format = format;
    protected readonly nameOf = nameOf;
    protected readonly cityIds = CITY_IDS;
    protected readonly document = DOCUMENT;
    protected readonly insets = INSETS;
    protected readonly formatAnnouncement = formatAnnouncement;
    protected readonly data = demo.temperatures();
    protected readonly summaryId = `accessible-line-summary-${++instances}`;
    protected readonly factsId = `accessible-line-facts-${instances}`;
}
