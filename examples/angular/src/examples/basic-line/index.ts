import { Component } from "@angular/core";
import { CHART } from "@fragiola/charts-angular";
import { chartFormat } from "@fragiola/charts-angular/format";
import { styles } from "./styles";

// A line chart from an array of objects. The rows and one series are all the chart is told: the
// scales, the axes (`"x"` and `"y"`), the domains and the ticks are inferred, the tick labels and
// the tooltip's values are `Intl`'s, and the colours are the CSS's. Every part is the same part
// the composed examples use, drawing its default structure because it has no content.

const sales = [
    { month: "Jan", revenue: 42 },
    { month: "Feb", revenue: 48 },
    { month: "Mar", revenue: 45 },
    { month: "Apr", revenue: 57 },
    { month: "May", revenue: 63 },
    { month: "Jun", revenue: 61 },
    { month: "Jul", revenue: 72 },
    { month: "Aug", revenue: 69 },
    { month: "Sep", revenue: 78 },
    { month: "Oct", revenue: 84 },
    { month: "Nov", revenue: 81 },
    { month: "Dec", revenue: 93 },
];
const series = [{ kind: "line", x: "month", y: "revenue" }] as const;
const format = chartFormat({ locale: "en" });

@Component({
    selector: "app-basic-line",
    imports: [CHART],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">
                Revenue per month in 2025, thousands of dollars
            </figcaption>
            <div
                chartRoot
                [rows]="sales"
                [series]="series"
                [format]="format"
                [aspect]="2"
                [class]="styles.root"
            >
                <svg
                    chartPlot
                    aria-label="Revenue per month in 2025"
                    aria-roledescription="line chart"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="y" [lineClass]="styles.gridline" />
                    <svg:g chartSeries [class]="styles.series" />
                    <svg:g chartAxis axisId="x" [class]="styles.axis" />
                    <svg:g chartAxis axisId="y" [class]="styles.axis" />
                    <svg:g chartCrosshair [class]="styles.crosshair" />
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
                </svg>
                <div chartTooltip [class]="styles.tooltip"></div>
            </div>
        </figure>
    `,
})
export default class BasicLine {
    protected readonly styles = styles;
    protected readonly sales = sales;
    protected readonly series = series;
    protected readonly format = format;
}
