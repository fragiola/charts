import { Component } from "@angular/core";
import { CHART } from "@fragiola/charts-angular";
import { chartFormat } from "@fragiola/charts-angular/format";
import { styles } from "./styles";

// A range area: a band between two fields of each row. `base` names the field the area starts
// from (the lows), `y` the one it reaches (the highs); the value axis spans both, with no forced
// zero. The series draws the fill and both edges: `chartLine` is the top edge and
// `chartLine edge="base"` the lower one (`data-edge="base"`). The tooltip writes the base
// as a second value (`data-field="base"`).

const temperatures = [
    { month: "Jan", low: -3, high: 4 },
    { month: "Feb", low: -2, high: 6 },
    { month: "Mar", low: 1, high: 11 },
    { month: "Apr", low: 5, high: 16 },
    { month: "May", low: 9, high: 21 },
    { month: "Jun", low: 13, high: 25 },
    { month: "Jul", low: 15, high: 28 },
    { month: "Aug", low: 14, high: 27 },
    { month: "Sep", low: 10, high: 22 },
    { month: "Oct", low: 6, high: 15 },
    { month: "Nov", low: 2, high: 8 },
    { month: "Dec", low: -2, high: 5 },
];
const series = [
    {
        kind: "area",
        x: "month",
        y: "high",
        base: "low",
        id: "Temperature",
        curve: "monotone",
    },
] as const;
const format = chartFormat({ locale: "en" });

@Component({
    selector: "app-range-area",
    imports: [CHART],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">Average daily low and high per month, °C</figcaption>
            <div
                chartRoot
                [rows]="temperatures"
                [series]="series"
                [format]="format"
                [class]="styles.root"
            >
                <svg
                    chartPlot
                    aria-label="Average daily low and high temperature per month"
                    aria-roledescription="range area chart"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="y" [lineClass]="styles.gridline" />
                    <svg:g chartSeries [class]="styles.series">
                        <ng-template chartSeriesTemplate>
                            <svg:path chartArea />
                            <svg:path chartLine />
                            <svg:path chartLine edge="base" />
                        </ng-template>
                    </svg:g>
                    <svg:g chartAxis axisId="x" [class]="styles.axis" />
                    <svg:g chartAxis axisId="y" [class]="styles.axis" />
                    <svg:g chartCrosshair [class]="styles.crosshair" />
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
                </svg>
                <div chartTooltip data-testid="tooltip" [class]="styles.tooltip"></div>
            </div>
        </figure>
    `,
})
export default class RangeArea {
    protected readonly styles = styles;
    protected readonly temperatures = temperatures;
    protected readonly series = series;
    protected readonly format = format;
}
