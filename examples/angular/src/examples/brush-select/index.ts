import { Component } from "@angular/core";
import { CHART } from "@fragiola/charts-angular";
import { chartFormat } from "@fragiola/charts-angular/format";
import { demo } from "../_kit/data";
import { BrushSelection } from "./brush-selection";
import { styles } from "./styles";

// Brushing selects. A drag draws a rectangle over both axes (`dragAction="brush"` and
// `brushAxisIds`), and the app turns what it holds into the selection: `pointsInBrush` lists the
// points inside, and `selection.set` makes them the selection, so the points carry
// `data-selected` and an undo stack or a URL writer sees an ordinary command. The brush itself
// only marks the region; the selection is the app's choice. Escape clears the brush and keeps
// the selection; the button clears both.

const series = [{ kind: "scatter", x: "height", y: "weight" }] as const;
const brushAxes = ["x", "y"];
const chartValues = chartFormat({ locale: "en" });

@Component({
    selector: "app-brush-select",
    imports: [CHART, BrushSelection],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">Height (cm) and weight (kg) of 160 people</figcaption>
            <div
                chartRoot
                [rows]="rows"
                [series]="series"
                [format]="chartValues"
                dragAction="brush"
                [brushAxisIds]="brushAxes"
                data-testid="chart"
                [class]="styles.root"
            >
                <!-- inside the root, where injectChart finds the model -->
                <app-brush-selection />
                <div [class]="styles.frame">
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
                        <svg:rect chartBrush [class]="styles.brush" />
                        <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                        <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
                    </svg>
                </div>
            </div>
        </figure>
    `,
})
export default class BrushSelect {
    protected readonly styles = styles;
    protected readonly series = series;
    protected readonly brushAxes = brushAxes;
    protected readonly chartValues = chartValues;
    protected readonly rows = demo.measurements(160);
}
