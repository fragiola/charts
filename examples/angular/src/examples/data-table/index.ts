import { Component, signal } from "@angular/core";
import {
    CHART,
    type ChartDocument,
    type ChartSeriesState,
    type ChartTableSort,
} from "@fragiola/charts-angular";
import { Button } from "#/components/atoms/clickable";
import { demo, STATION_IDS } from "../_kit/data";
import { format } from "../_kit/format";
import { styles } from "./styles";

// The chart's data as a table, for whoever reads a table better than a line. `[chartDataTable]`
// joins the series on x: three stations that report on different weeks still make one table, a
// row per week and a column per station, with an empty cell where a station has no reading. It
// sorts by any column (rows with nothing in that column come last, both ways), renders only the
// rows in view and says the real size with `aria-rowcount`. The order is the app's state here
// (`[(sort)]`), so a button of its own can ask for the wettest weeks. The table is a native
// `table`; its caption, column names and cells are this file's.

const NAMES: Record<string, string> = {
    coast: "Coast",
    valley: "Valley",
    peak: "Peak",
};
const nameOf = (seriesId: string) => NAMES[seriesId] ?? seriesId;

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "week", dimension: "x", scale: "time", timeZone: "UTC" },
        { id: "rain", dimension: "y", scale: "linear", nice: true },
    ],
    series: STATION_IDS.map((id) => ({
        id,
        kind: "line" as const,
        xAxisId: "week",
        yAxisId: "rain",
    })),
};

const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

const BY_WEEK: ChartTableSort = { direction: "ascending" };
const WETTEST_ON_THE_COAST: ChartTableSort = {
    seriesId: "coast",
    direction: "descending",
};

@Component({
    selector: "app-data-table",
    imports: [CHART, Button],
    template: `
        <div chartRoot [document]="document" [data]="data" [insets]="insets" [class]="styles.root">
            <div data-testid="chart" [class]="styles.frame">
                <svg
                    chartPlot
                    aria-label="Weekly rainfall at the Coast, Valley and Peak stations, January to June 2025"
                    aria-roledescription="line chart"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="rain" [lineClass]="styles.gridline" />
                    <svg:g chartSeries>
                        <!-- each reading is a point of its own: the line only joins them; both take
                             the series' colour from the line's state -->
                        <ng-template chartSeriesTemplate>
                            <svg:path
                                chartLine
                                #line="chartLine"
                                [class]="lineClass(line.state())"
                            />
                            <svg:circle
                                *chartPoints="let point"
                                [chartPoint]="point"
                                [class]="pointClass(line.state())"
                            />
                        </ng-template>
                    </svg:g>
                    <svg:g chartAxis axisId="week">
                        <svg:g *chartAxisTicks="let tick; let axis = axis" [chartAxisTick]="tick">
                            <svg:line y2="5" [class]="styles.tickMark" />
                            <svg:text y="20" text-anchor="middle" [class]="styles.tickLabel">{{ format.tick(tick.value, axis.interval) }}</svg:text>
                        </svg:g>
                    </svg:g>
                    <svg:g chartAxis axisId="rain">
                        <svg:g *chartAxisTicks="let tick" [chartAxisTick]="tick">
                            <svg:text x="-8" dy="0.32em" text-anchor="end" [class]="styles.tickLabel">{{ format.number(tick.value) }}</svg:text>
                        </svg:g>
                    </svg:g>
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator r="7" [class]="styles.focusIndicator" />
                </svg>
                <div chartLegend role="group" aria-label="Stations" [class]="styles.legend">
                    <button
                        *chartLegendTemplate="let series"
                        [chartLegendItem]="series.id"
                        [class]="styles.legendItem"
                    >
                        <span aria-hidden="true" [class]="styles.swatch(series.id)"></span>
                        {{ nameOf(series.id) }}
                    </button>
                </div>
            </div>
            <div [class]="styles.bar">
                <button kitButton variant="outline" size="sm" (click)="sort.set(wettest)">Wettest weeks on the coast</button>
                <button kitButton variant="outline" size="sm" (click)="sort.set(byWeek)">In date order</button>
            </div>
            <div
                chartDataTable
                [(sort)]="sort"
                [seriesIds]="stationIds"
                [rowHeight]="28"
                caption="Rainfall per week at three stations, January to June 2025, in millimetres"
                data-testid="data-table"
                [class]="styles.table"
            >
                <ng-template chartDataTableHeaderTemplate>
                    <!-- the app's arrows on the sorted column; the order itself is the header's
                         aria-sort -->
                    <th chartDataTableHeader>
                        <button chartDataTableSort [class]="styles.sort">
                            Week of
                            <span aria-hidden="true" [class]="styles.sortAscending">↑</span>
                            <span aria-hidden="true" [class]="styles.sortDescending">↓</span>
                        </button>
                    </th>
                    @for (id of stationIds; track id) {
                        <th chartDataTableHeader [seriesId]="id" [class]="styles.numericHeader">
                            <button chartDataTableSort [class]="styles.sort">
                                {{ nameOf(id) }}
                                <span aria-hidden="true" [class]="styles.sortAscending">↑</span>
                                <span aria-hidden="true" [class]="styles.sortDescending">↓</span>
                            </button>
                        </th>
                    }
                </ng-template>
                <!-- A row is one week: its header, then each station's reading. A station with no
                     point that week has no index; a lost reading is a point whose value is not a
                     number. The two are told apart in words, not left as two kinds of blank. -->
                <ng-template chartDataTableRowTemplate let-row>
                    <th scope="row" [class]="styles.rowHeader">{{ format.day(row.key) }}</th>
                    @for (cell of row.cells; track cell.seriesId) {
                        <td [class]="styles.numericCell">
                            @if (cell.index === undefined) {
                                <span [class]="styles.missing">no report</span>
                            } @else if (isNaN(cell.value)) {
                                <span [class]="styles.missing">lost</span>
                            } @else {{{ format.number(cell.value) }}}
                        </td>
                    }
                </ng-template>
            </div>
        </div>
    `,
})
export default class DataTable {
    protected readonly styles = styles;
    /** The line's classes: its series' colour, read from its state, and its stroke. */
    protected lineClass(state: ChartSeriesState): string {
        return `${styles.series(state)} ${styles.line}`;
    }
    /** A point's classes: its series' colour, read from the line's state, and its shape. */
    protected pointClass(state: ChartSeriesState): string {
        return `${styles.series(state)} ${styles.point}`;
    }
    protected readonly format = format;
    protected readonly nameOf = nameOf;
    protected readonly document = DOCUMENT;
    protected readonly insets = INSETS;
    protected readonly stationIds = STATION_IDS;
    protected readonly byWeek = BY_WEEK;
    protected readonly wettest = WETTEST_ON_THE_COAST;
    protected readonly isNaN = Number.isNaN;
    protected readonly data = demo.stations();
    protected readonly sort = signal<ChartTableSort>(BY_WEEK);
}
