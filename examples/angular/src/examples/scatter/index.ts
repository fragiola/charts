import { Component } from "@angular/core";
import { CHART } from "@fragiola/charts-angular";
import { chartFormat } from "@fragiola/charts-angular/format";
import { demo } from "../_kit/data";
import { styles } from "./styles";

// A scatter plot from rows in no order: two number fields, a point per row. Both axes keep the
// data's own ends (a scatter is not measured from zero) and both have gridlines. The points are
// SVG circles here; for thousands of them, see the canvas example.

const series = [{ kind: "scatter", x: "height", y: "weight" }] as const;
const format = chartFormat({ locale: "en" });

@Component({
    selector: "app-scatter",
    imports: [CHART],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">Height (cm) and weight (kg) of 160 people</figcaption>
            <div
                chartRoot
                [rows]="rows"
                [series]="series"
                [format]="format"
                [class]="styles.root"
            >
                <svg
                    chartPlot
                    aria-label="Weight against height for 160 people"
                    aria-roledescription="scatter plot"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="x" [lineClass]="styles.gridline" />
                    <svg:g chartGridlines axisId="y" [lineClass]="styles.gridline" />
                    <svg:g chartSeries [class]="styles.series" />
                    <svg:g chartAxis axisId="x" [class]="styles.axis" />
                    <svg:g chartAxis axisId="y" [class]="styles.axis" />
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
                </svg>
                <div chartTooltip data-testid="tooltip" [class]="styles.tooltip"></div>
            </div>
        </figure>
    `,
})
export default class Scatter {
    protected readonly styles = styles;
    protected readonly rows = demo.measurements(160);
    protected readonly series = series;
    protected readonly format = format;
}
