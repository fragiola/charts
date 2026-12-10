import { Component } from "@angular/core";
import { CHART } from "@fragiola/charts-angular";
import { chartFormat } from "@fragiola/charts-angular/format";
import { demo } from "../_kit/data";
import { styles } from "./styles";

// Two series over dates: a `Date` field is a time axis, with its ticks and their labels chosen
// from the span shown. A series with no `id` takes its field's name, which is what the legend
// and the tooltip show: the fields are named as they should read. The tooltip and the
// crosshair show every series at the pointer's day
// (`scope="axis"`). Wheel zooms, drag pans, a double click resets.

const series = [
    { kind: "line", x: "day", y: "Solar" },
    { kind: "line", x: "day", y: "Wind" },
] as const;
const format = chartFormat({ locale: "en" });
/** room for the legend over the plot, and for the two lines of a time axis' labels under it */
const insets = { top: 40, bottom: 44 };

@Component({
    selector: "app-time-lines",
    imports: [CHART],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">Daily output in the first quarter of 2025, MWh</figcaption>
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
                    aria-label="Daily output of the solar and wind farms, January to March 2025"
                    aria-roledescription="line chart"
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
                <div chartLegend role="group" aria-label="Series" [class]="styles.legend"></div>
            </div>
        </figure>
    `,
})
export default class TimeLines {
    protected readonly styles = styles;
    protected readonly rows = demo.energyRows();
    protected readonly series = series;
    protected readonly format = format;
    protected readonly insets = insets;
}
