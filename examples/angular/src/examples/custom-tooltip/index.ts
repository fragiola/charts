import { Component } from "@angular/core";
import {
    CHART,
    type ChartDocument,
    type ChartSeriesState,
    type ChartTooltipState,
} from "@fragiola/charts-angular";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import { styles } from "./styles";

// A tooltip of your own for a whole month. `scope="axis"` hands the tooltip's state every
// series' point at the pointer's place (`state().points`), so its content can sort them, add a
// total and draw each one's share; the crosshair takes the same scope, so the markers on the lines
// are the rows of the tooltip. The part places the tooltip (above the pointer here, flipping and
// staying inside the plot) and says where it ended in `data-side`. Its title, rows, swatches, names
// and values are the tooltip's parts (`[chartTooltipTitle]`, `[chartTooltipItem]`, ...) on the
// table's own elements; the words, the order, the shares and the total are this file's.

const NAMES: Record<string, string> = {
    core: "Core",
    cloud: "Cloud",
    support: "Support",
};

function documentOf(months: readonly string[]): ChartDocument {
    return {
        version: 1,
        axes: [
            { id: "month", dimension: "x", scale: "band", categories: months },
            { id: "revenue", dimension: "y", scale: "linear", nice: true },
        ],
        series: Object.keys(NAMES).map((id) => ({
            id,
            kind: "line" as const,
            xAxisId: "month",
            yAxisId: "revenue",
        })),
    };
}

const INSETS = { top: 16, bottom: 32, start: 48, end: 16 };

@Component({
    selector: "app-custom-tooltip",
    imports: [CHART],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">Revenue by product line in 2025, thousands of dollars</figcaption>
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
                    aria-label="Revenue by month for the Core, Cloud and Support lines in 2025"
                    aria-roledescription="line chart"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="revenue" [lineClass]="styles.gridline" />
                    <svg:g chartSeries>
                        <svg:path *chartSeriesTemplate chartLine #line="chartLine" [class]="lineClass(line.state())" />
                    </svg:g>
                    <svg:g chartAxis axisId="month">
                        <svg:line chartAxisLine [class]="styles.axisLine" />
                        <!-- a band axis' tick value is its category's index -->
                        <svg:g *chartAxisTicks="let tick" [chartAxisTick]="tick">
                            <svg:text y="20" text-anchor="middle" [class]="styles.tickLabel">{{ format.month(tick.value) }}</svg:text>
                        </svg:g>
                    </svg:g>
                    <svg:g chartAxis axisId="revenue">
                        <svg:g *chartAxisTicks="let tick" [chartAxisTick]="tick">
                            <svg:text x="-8" dy="0.32em" text-anchor="end" [class]="styles.tickLabel">{{ format.number(tick.value) }}</svg:text>
                        </svg:g>
                    </svg:g>
                    <!-- the same scope as the tooltip: a marker per row -->
                    <svg:g chartCrosshair scope="axis" [class]="styles.crosshair" />
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
                </svg>
                <div
                    chartTooltip
                    #tooltip="chartTooltip"
                    scope="axis"
                    side="top"
                    offset="16"
                    data-testid="tooltip"
                    [class]="styles.tooltip"
                >
                    <!-- the month once, a row per series from the largest down, each with its share, then the total -->
                    @if (tooltip.state(); as state) {
                        @let total = totalOf(state);
                        <div chartTooltipTitle [class]="styles.tooltipTitle">{{ format.month(state.target.index) }} 2025</div>
                        <table [class]="styles.tooltipTable">
                            <tbody>
                                @for (point of rowsOf(state); track point.seriesId) {
                                    <!-- a row of the table, with the item's data-series-id and data-target (the series under the pointer) -->
                                    <tr [chartTooltipItem]="point" [class]="styles.tooltipRow">
                                        <th chartTooltipLabel scope="row" [class]="styles.tooltipName">
                                            <span chartTooltipMarker [class]="styles.swatch(point.seriesId)"></span>
                                            {{ names[point.seriesId] }}
                                        </th>
                                        <td chartTooltipValue [class]="styles.tooltipValue">\${{ format.number(point.y) }}k</td>
                                        <td [class]="styles.tooltipShare">{{ format.percent(point.y / total) }}</td>
                                    </tr>
                                }
                            </tbody>
                            <tfoot>
                                <tr [class]="styles.tooltipTotal">
                                    <th scope="row" [class]="styles.tooltipName">Total</th>
                                    <td [class]="styles.tooltipValue">\${{ format.number(total) }}k</td>
                                    <td></td>
                                </tr>
                            </tfoot>
                        </table>
                    }
                </div>
            </div>
        </figure>
    `,
})
export default class CustomTooltip {
    protected readonly styles = styles;
    protected readonly format = format;
    protected readonly names = NAMES;
    protected readonly insets = INSETS;
    private readonly revenue = demo.revenue();
    protected readonly data = this.revenue.data;
    protected readonly document = documentOf(this.revenue.months);

    // the series' colour, from the line's state, and the line's own look
    protected lineClass(state: ChartSeriesState) {
        return `${styles.series(state)} ${styles.line}`;
    }

    protected totalOf(state: ChartTooltipState) {
        return state.points.reduce((sum, point) => sum + point.y, 0);
    }

    protected rowsOf(state: ChartTooltipState) {
        return [...state.points].sort((a, b) => b.y - a.y);
    }
}
