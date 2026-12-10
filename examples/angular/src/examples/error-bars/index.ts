import { Component } from "@angular/core";
import { CHART } from "@fragiola/charts-angular";
import { chartFormat } from "@fragiola/charts-angular/format";
import { styles } from "./styles";

// Error bars: three series over the same months. A range area (`base` to `y`) is the normal
// band behind the rest, bars are each month's mean, and a `rule` series stands from each
// month's low (`base`) to its high, at the middle of the month's band, with a cap across each
// end (`[chartRule]="rule" cap="10"`, in pixels). Series are drawn in the order they are given.
// The tooltip lists every series at the month, each rule with its low.

const months = [
    {
        month: "Jan",
        mean: 42,
        low: 36,
        high: 49,
        normalLow: 35,
        normalHigh: 50,
    },
    {
        month: "Feb",
        mean: 47,
        low: 40,
        high: 55,
        normalLow: 37,
        normalHigh: 53,
    },
    {
        month: "Mar",
        mean: 53,
        low: 45,
        high: 60,
        normalLow: 41,
        normalHigh: 57,
    },
    {
        month: "Apr",
        mean: 58,
        low: 52,
        high: 66,
        normalLow: 46,
        normalHigh: 62,
    },
    {
        month: "May",
        mean: 64,
        low: 55,
        high: 71,
        normalLow: 52,
        normalHigh: 67,
    },
    {
        month: "Jun",
        mean: 69,
        low: 63,
        high: 77,
        normalLow: 57,
        normalHigh: 72,
    },
];
const series = [
    {
        kind: "area",
        x: "month",
        y: "normalHigh",
        base: "normalLow",
        id: "Normal",
    },
    { kind: "bar", x: "month", y: "mean", id: "Mean" },
    { kind: "rule", x: "month", y: "high", base: "low", id: "Range" },
] as const;
const format = chartFormat({ locale: "en" });

@Component({
    selector: "app-error-bars",
    imports: [CHART],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">Daily output per month: mean, low to high, and the normal band</figcaption>
            <div
                chartRoot
                [rows]="months"
                [series]="series"
                [format]="format"
                [class]="styles.root"
            >
                <svg
                    chartPlot
                    aria-label="Daily output per month from January to June, with its range and the normal band"
                    aria-roledescription="bar chart with error bars"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="y" [lineClass]="styles.gridline" />
                    <svg:g chartSeries [class]="styles.series">
                        <ng-template chartSeriesTemplate let-series>
                            @switch (series.kind) {
                                @case ("rule") {
                                    <svg:path *chartRules="let rule" [chartRule]="rule" cap="10" />
                                }
                                @case ("bar") {
                                    <svg:rect *chartBars="let bar" [chartBar]="bar" />
                                }
                                @default {
                                    <svg:path chartArea />
                                    <svg:path chartLine />
                                    <svg:path chartLine edge="base" />
                                }
                            }
                        </ng-template>
                    </svg:g>
                    <svg:g chartAxis axisId="x" [class]="styles.axis" />
                    <svg:g chartAxis axisId="y" [class]="styles.axis" />
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
                </svg>
                <div chartTooltip scope="axis" data-testid="tooltip" [class]="styles.tooltip"></div>
            </div>
        </figure>
    `,
})
export default class ErrorBars {
    protected readonly styles = styles;
    protected readonly months = months;
    protected readonly series = series;
    protected readonly format = format;
}
