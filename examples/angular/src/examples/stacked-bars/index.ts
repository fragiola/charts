import { Component } from "@angular/core";
import { CHART } from "@fragiola/charts-angular";
import { chartFormat } from "@fragiola/charts-angular/format";
import { styles } from "./styles";

// Bars piled on each other: `stack: true` on each series is all it takes, and the value axis
// reaches the stack's total. Hiding a series in the legend closes the pile.

const sales = [
    { quarter: "Q1", Core: 120, Cloud: 64, Support: 38 },
    { quarter: "Q2", Core: 132, Cloud: 81, Support: 41 },
    { quarter: "Q3", Core: 128, Cloud: 97, Support: 47 },
    { quarter: "Q4", Core: 151, Cloud: 118, Support: 52 },
];
const series = [
    { kind: "bar", x: "quarter", y: "Core", stack: true },
    { kind: "bar", x: "quarter", y: "Cloud", stack: true },
    { kind: "bar", x: "quarter", y: "Support", stack: true },
] as const;
const format = chartFormat({ locale: "en" });
/** room for the legend over the plot */
const insets = { top: 40 };

@Component({
    selector: "app-stacked-bars",
    imports: [CHART],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">Revenue by product line per quarter of 2025, thousands of dollars</figcaption>
            <div
                chartRoot
                [rows]="sales"
                [series]="series"
                [format]="format"
                [insets]="insets"
                [class]="styles.root"
            >
                <svg
                    chartPlot
                    aria-label="Revenue per quarter of 2025, the Core, Cloud and Support lines stacked"
                    aria-roledescription="bar chart"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="y" [lineClass]="styles.gridline" />
                    <svg:g chartSeries [class]="styles.series" />
                    <svg:g chartAxis axisId="x" [class]="styles.axis" />
                    <svg:g chartAxis axisId="y" [class]="styles.axis" />
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
                </svg>
                <div chartTooltip scope="axis" data-testid="tooltip" [class]="styles.tooltip"></div>
                <div chartLegend role="group" aria-label="Product lines" [class]="styles.legend"></div>
            </div>
        </figure>
    `,
})
export default class StackedBars {
    protected readonly styles = styles;
    protected readonly sales = sales;
    protected readonly series = series;
    protected readonly format = format;
    protected readonly insets = insets;
}
