import { Component } from "@angular/core";
import {
    CHART,
    type ChartDocument,
    createChartData,
    rankColumns,
} from "@fragiola/charts-angular";
import { chartFormat } from "@fragiola/charts-angular/format";
import { styles } from "./styles";

// A bump chart: each city's rank among the five, year by year. `rankColumns` ranks the
// columns at each index (rank 1 the most visitors) and keeps the value each was ranked by in
// `fields.value`; the series are stored with both, so the tooltip writes the rank and, after it,
// the visitors (`data-field="value"`), and a data table would have them as a column. The rank
// axis is `reversed` (1 at the top), the lines `monotone`, with a point at each year.

const years = ["2019", "2020", "2021", "2022", "2023", "2024", "2025"];
/** overnight visitors, millions (illustrative) */
const visitors = {
    Barcelona: [9.5, 1.6, 2.6, 6.8, 8.6, 8.9, 8.8],
    Madrid: [7.6, 1.9, 2.9, 6.1, 8.1, 8.7, 9.0],
    Lisbon: [4.2, 2.1, 2.7, 3.9, 4.6, 5.1, 5.4],
    Seville: [3.1, 0.7, 1.5, 2.9, 3.6, 4.2, 4.5],
    Porto: [3.0, 0.9, 1.4, 3.2, 3.8, 4.0, 4.1],
};
const cities = Object.keys(visitors) as (keyof typeof visitors)[];

const document: ChartDocument = {
    version: 1,
    axes: [
        { id: "year", dimension: "x", scale: "band", categories: years },
        {
            id: "rank",
            dimension: "y",
            scale: "linear",
            reversed: true,
            extent: [0.5, 5.5],
            nice: false,
            tickCount: 5,
        },
    ],
    series: cities.map((id) => ({
        id,
        kind: "line" as const,
        xAxisId: "year",
        yAxisId: "rank",
        curve: "monotone" as const,
    })),
};

/** The store: each city's ranks as `y`, its visitors in `fields.value`. */
function rankedData() {
    const data = createChartData();
    const x = years.map((_, index) => index);
    const ranked = rankColumns(cities.map((city) => visitors[city]));
    cities.forEach((city, index) => {
        const column = ranked[index];
        if (column) data.set(city, { x, y: column.y, fields: column.fields });
    });
    return data;
}

const format = chartFormat({ locale: "en" });
/** room for the legend over the plot, and for the years and the ranks beside it */
const insets = { top: 40, bottom: 32, start: 32, end: 16 };

@Component({
    selector: "app-bump",
    imports: [CHART],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">Rank of five cities by overnight visitors, 2019 to 2025</figcaption>
            <div
                chartRoot
                [document]="document"
                [data]="data"
                [format]="format"
                [insets]="insets"
                [class]="styles.root"
            >
                <svg
                    chartPlot
                    aria-label="Rank of Barcelona, Madrid, Lisbon, Seville and Porto by overnight visitors, 2019 to 2025"
                    aria-roledescription="bump chart"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="rank" [lineClass]="styles.gridline" />
                    <svg:g chartSeries [class]="styles.series">
                        <ng-template chartSeriesTemplate>
                            <svg:path chartLine />
                            <svg:circle *chartPoints="let point" [chartPoint]="point" />
                        </ng-template>
                    </svg:g>
                    <svg:g chartAxis axisId="year" [class]="styles.axis" />
                    <svg:g chartAxis axisId="rank" [class]="styles.axis" />
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator r="7" [class]="styles.focusIndicator" />
                </svg>
                <div chartTooltip data-testid="tooltip" [class]="styles.tooltip"></div>
                <div chartLegend role="group" aria-label="Cities" [class]="styles.legend"></div>
            </div>
        </figure>
    `,
})
export default class Bump {
    protected readonly styles = styles;
    protected readonly document = document;
    protected readonly data = rankedData();
    protected readonly format = format;
    protected readonly insets = insets;
}
