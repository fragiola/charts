import { Component } from "@angular/core";
import { CHART } from "@fragiola/charts-angular";
import { chartFormat } from "@fragiola/charts-angular/format";
import { demo } from "../_kit/data";
import { styles } from "./styles";

// Areas piled over dates: each series names the stack (`stack: true`), and each layer starts
// where the one under it ends. The tooltip reads every plan at the pointer's week.

const series = [
    { kind: "area", x: "week", y: "Free", stack: true },
    { kind: "area", x: "week", y: "Team", stack: true },
    { kind: "area", x: "week", y: "Business", stack: true },
] as const;
const format = chartFormat({ locale: "en", notation: "compact" });
/** room for the legend over the plot, and for the two lines of a time axis' labels under it */
const insets = { top: 40, bottom: 44 };

@Component({
    selector: "app-stacked-area",
    imports: [CHART],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">Active users by plan per week, first half of 2025</figcaption>
            <div
                chartRoot
                [rows]="rows"
                [series]="series"
                timeZone="UTC"
                [format]="format"
                [insets]="insets"
                [class]="styles.root"
            >
                <svg
                    chartPlot
                    aria-label="Active users per week by plan, January to June 2025, stacked"
                    aria-roledescription="area chart"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="y" [lineClass]="styles.gridline" />
                    <svg:g chartSeries [class]="styles.series" />
                    <svg:g chartAxis axisId="x" [class]="styles.axis" />
                    <svg:g chartAxis axisId="y" [class]="styles.axis" />
                    <svg:g chartCrosshair scope="axis" [class]="styles.crosshair" />
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
                </svg>
                <div chartTooltip scope="axis" data-testid="tooltip" [class]="styles.tooltip"></div>
                <div chartLegend reversed role="group" aria-label="Plans" [class]="styles.legend"></div>
            </div>
        </figure>
    `,
})
export default class StackedArea {
    protected readonly styles = styles;
    protected readonly rows = demo.usersRows();
    protected readonly series = series;
    protected readonly format = format;
    protected readonly insets = insets;
}
