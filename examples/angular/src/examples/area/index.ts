import { Component } from "@angular/core";
import { CHART } from "@fragiola/charts-angular";
import { chartFormat } from "@fragiola/charts-angular/format";
import { styles } from "./styles";

// An area over months: the fill under a line, down to zero (an area is measured from it, so the
// value axis starts there). `curve` smooths it without overshooting a point. The default series
// part draws an area as two paths: the fill, and its top edge as a line.

const signups = [
    { month: "Jan", signups: 310 },
    { month: "Feb", signups: 420 },
    { month: "Mar", signups: 390 },
    { month: "Apr", signups: 560 },
    { month: "May", signups: 640 },
    { month: "Jun", signups: 610 },
    { month: "Jul", signups: 790 },
    { month: "Aug", signups: 880 },
];
const series = [
    { kind: "area", x: "month", y: "signups", curve: "monotone" },
] as const;
const format = chartFormat({ locale: "en" });

@Component({
    selector: "app-area",
    imports: [CHART],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">New accounts per month, 2025</figcaption>
            <div
                chartRoot
                [rows]="signups"
                [series]="series"
                [format]="format"
                [class]="styles.root"
            >
                <svg
                    chartPlot
                    aria-label="New accounts per month, January to August 2025"
                    aria-roledescription="area chart"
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
                <div chartTooltip data-testid="tooltip" [class]="styles.tooltip"></div>
            </div>
        </figure>
    `,
})
export default class Area {
    protected readonly styles = styles;
    protected readonly signups = signups;
    protected readonly series = series;
    protected readonly format = format;
}
