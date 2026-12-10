import { Component, signal } from "@angular/core";
import { CHART, type PointRef } from "@fragiola/charts-angular";
import { chartFormat } from "@fragiola/charts-angular/format";
import { Button } from "#/components/atoms/clickable";
import { format } from "../_kit/format";
import { NAMES, SALES, SERIES, type Types } from "./chart";
import { StoresSwitch } from "./stores-switch";
import { styles } from "./styles";

// Typed ids on the rows path. A chart made from `rows` and `series` has ids too: each series is
// named after the field it measures and the axes are `x` and `y`. `chart.ts` reads them from
// the spec into the registry; the root takes it from the selection it is bound to, so an
// injection function's argument, a two-way binding and a command's payload are checked like those
// of a chart made from a document. Change `"stores"` to `"store"` in stores-switch.ts and it does not
// compile; in `chart.ts` the series are checked against the rows' type (`defineSeries<Sale>()`)
// the same way.

const chartValues = chartFormat({ locale: "en" });
/** room for the legend over the plot */
const insets = { top: 40 };

@Component({
    selector: "app-typed-rows",
    imports: [CHART, Button, StoresSwitch],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">Sales per quarter of 2025, thousands of dollars</figcaption>
            <div
                chartRoot
                [(selection)]="selection"
                [rows]="sales"
                [series]="series"
                [format]="chartValues"
                [insets]="insets"
                data-testid="chart"
                [class]="styles.root"
            >
                <div [class]="styles.bar">
                    <button kitButton appStoresSwitch variant="outline" size="sm">Show the stores</button>
                    <output data-testid="picked" [class]="styles.picked">{{ picked() }}</output>
                </div>
                <div [class]="styles.frame">
                    <svg
                        chartPlot
                        aria-label="Sales per quarter of 2025, online and in stores"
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
                    <div chartLegend role="group" aria-label="Channels" [class]="styles.legend">
                        <button
                            *chartLegendTemplate="let series"
                            [chartLegendItem]="series.id"
                            [class]="styles.legendItem"
                        >
                            <span chartLegendMarker [class]="swatch(series.id)"></span>
                            <span chartLegendLabel>{{ name(series.id) }}</span>
                        </button>
                    </div>
                </div>
            </div>
        </figure>
    `,
})
export default class TypedRows {
    protected readonly styles = styles;
    protected readonly sales = SALES;
    protected readonly series = SERIES;
    protected readonly chartValues = chartValues;
    protected readonly insets = insets;
    // a two-way binding typed by the registry: `point.seriesId` is "online" | "stores"
    protected readonly selection = signal<readonly PointRef<Types>[]>([]);

    protected picked() {
        const point = this.selection()[0];
        if (!point) return "Click a bar";
        const row = SALES[point.index];
        return `${NAMES[point.seriesId]}, ${row?.quarter}: ${format.number(row?.[point.seriesId] ?? 0)} thousand`;
    }

    // a legend template's `let series` is the root's series, untyped by the registry: the
    // series of this chart are the registry's
    protected name(id: string) {
        return NAMES[id as Types["seriesId"]];
    }

    protected swatch(id: string) {
        return styles.swatch(id as Types["seriesId"]);
    }
}
