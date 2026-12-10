import { Component } from "@angular/core";
import { CHART } from "@fragiola/charts-angular";
import { chartFormat } from "@fragiola/charts-angular/format";
import { styles } from "./styles";

// A bubble chart: a scatter series with a `size` field. Each point's area follows its size, on a
// square-root scale from zero to the largest size, mapped to the series' `sizeRange` (the
// smallest and the largest radius, in pixels). `[chartPoint]` draws each bubble at its own
// radius, and the focus indicator circles a focused bubble at its radius; the tooltip writes the
// rating and the units sold.

const products = [
    { product: "Basic", price: 12, rating: 3.4, sold: 5200 },
    { product: "Lite", price: 19, rating: 3.9, sold: 3100 },
    { product: "Plus", price: 29, rating: 4.2, sold: 4100 },
    { product: "Pro", price: 49, rating: 4.5, sold: 1800 },
    { product: "Studio", price: 79, rating: 4.6, sold: 650 },
    { product: "Team", price: 99, rating: 4.1, sold: 900 },
    { product: "Max", price: 139, rating: 4.8, sold: 240 },
];
const series = [
    {
        kind: "scatter",
        x: "price",
        y: "rating",
        size: "sold",
        sizeRange: [4, 28],
        id: "Products",
    },
] as const;
const format = chartFormat({ locale: "en" });
/** room around the data: no bubble is cut by the plot's edge */
const axes = { x: { extent: [0, 160] }, y: { extent: [3, 5] } } as const;

@Component({
    selector: "app-bubble",
    imports: [CHART],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">Price ($), rating and units sold of seven plans</figcaption>
            <div
                chartRoot
                [rows]="products"
                [series]="series"
                [format]="format"
                [axes]="axes"
                [class]="styles.root"
            >
                <svg
                    chartPlot
                    aria-label="Rating against price for seven plans, sized by units sold"
                    aria-roledescription="bubble chart"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="x" [lineClass]="styles.gridline" />
                    <svg:g chartGridlines axisId="y" [lineClass]="styles.gridline" />
                    <svg:g chartSeries [class]="styles.series" />
                    <svg:g chartAxis axisId="x" [class]="styles.axis" />
                    <svg:g chartAxis axisId="y" [class]="styles.axis" />
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator [class]="styles.focusIndicator" />
                </svg>
                <div chartTooltip data-testid="tooltip" [class]="styles.tooltip"></div>
            </div>
        </figure>
    `,
})
export default class Bubble {
    protected readonly styles = styles;
    protected readonly products = products;
    protected readonly series = series;
    protected readonly format = format;
    protected readonly axes = axes;
}
