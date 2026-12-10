import { Component } from "@angular/core";
import {
    CHART,
    type ChartDocument,
    createChartData,
} from "@fragiola/charts-angular";
import { chartFormat } from "@fragiola/charts-angular/format";
import { styles } from "./styles";

// Bars on a time axis: one bar per month, from the first of the month to the next first, so each
// bar is as wide as its month (February the narrowest). The axis says so (`barInterval: "month"`),
// in its zone (`timeZone`); a bar's place is its `x`, anywhere in its month. The padding between
// bars, a gap and stacking are the band axis' options (`bandPadding`, `barGap`, `barMode`).

const document: ChartDocument = {
    version: 1,
    timeZone: "UTC",
    axes: [
        {
            id: "month",
            dimension: "x",
            scale: "time",
            barInterval: "month",
        },
        { id: "rain", dimension: "y", scale: "linear", nice: true },
    ],
    series: [
        { id: "Rainfall", kind: "bar", xAxisId: "month", yAxisId: "rain" },
    ],
};

/** monthly rainfall, mm (illustrative) */
const rainfall = [98, 91, 62, 66, 41, 14, 4, 6, 31, 88, 121, 112];

/** The store: one bar per month, each at the first of its month. */
function monthlyData() {
    const data = createChartData();
    data.set("Rainfall", {
        x: rainfall.map((_, month) => Date.UTC(2025, month, 1)),
        y: rainfall,
    });
    return data;
}

const format = chartFormat({ locale: "en" });
/** room for the two lines of a time axis' labels under the plot, and for the values beside it */
const insets = { top: 16, bottom: 44, start: 40, end: 28 };

@Component({
    selector: "app-time-bars",
    imports: [CHART],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">Monthly rainfall, 2025, mm</figcaption>
            <div
                chartRoot
                [document]="document"
                [data]="data"
                [format]="format"
                [insets]="insets"
                [height]="300"
                [class]="styles.root"
            >
                <svg
                    chartPlot
                    aria-label="Monthly rainfall in 2025, twelve bars from January to December, each as wide as its month"
                    aria-roledescription="bar chart"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="rain" [lineClass]="styles.gridline" />
                    <svg:g chartSeries [class]="styles.series" />
                    <svg:g chartAxis axisId="month" [class]="styles.axis" />
                    <svg:g chartAxis axisId="rain" [class]="styles.axis" />
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
                </svg>
                <div chartTooltip data-testid="tooltip" [class]="styles.tooltip"></div>
            </div>
        </figure>
    `,
})
export default class TimeBars {
    protected readonly styles = styles;
    protected readonly document = document;
    protected readonly data = monthlyData();
    protected readonly format = format;
    protected readonly insets = insets;
}
