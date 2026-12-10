import { Component } from "@angular/core";
import { CHART } from "@fragiola/charts-angular";
import { chartFormat } from "@fragiola/charts-angular/format";
import { styles } from "./styles";

// A streamgraph: areas piled as a stack (`stack: true`), on a baseline that moves instead of
// zero. The value axis says how: `stackOffset: "wiggle"` moves the baseline so the layers slope
// as little as they can ("silhouette" would centre each month on zero), and
// `stackOrder: "inside-out"` puts the largest genre in the middle and the others around it. The
// value axis has no zero to show, so only the months are drawn; the tooltip reads every genre's
// hours at the pointer's month.

const hours = {
    Pop: [42, 45, 48, 52, 58, 63, 70, 66, 58, 52, 48, 46],
    Rock: [30, 29, 28, 27, 26, 26, 25, 27, 29, 31, 33, 34],
    "Hip-hop": [18, 20, 24, 28, 32, 35, 37, 38, 36, 33, 30, 28],
    Jazz: [12, 13, 12, 11, 10, 9, 9, 10, 12, 14, 16, 18],
    Electronic: [8, 10, 14, 20, 28, 36, 42, 40, 30, 20, 14, 10],
};
const rows = hours.Pop.map((_, month) => ({
    month: new Date(Date.UTC(2025, month, 1)),
    Pop: hours.Pop[month],
    Rock: hours.Rock[month],
    "Hip-hop": hours["Hip-hop"][month],
    Jazz: hours.Jazz[month],
    Electronic: hours.Electronic[month],
}));
const series = [
    { kind: "area", x: "month", y: "Pop", stack: true, curve: "monotone" },
    { kind: "area", x: "month", y: "Rock", stack: true, curve: "monotone" },
    { kind: "area", x: "month", y: "Hip-hop", stack: true, curve: "monotone" },
    { kind: "area", x: "month", y: "Jazz", stack: true, curve: "monotone" },
    {
        kind: "area",
        x: "month",
        y: "Electronic",
        stack: true,
        curve: "monotone",
    },
] as const;
const axes = {
    y: { stackOffset: "wiggle", stackOrder: "inside-out" },
} as const;
const format = chartFormat({ locale: "en" });
/** room for the legend over the plot, and for the two lines of a time axis' labels under it */
const insets = { top: 40, bottom: 44 };

@Component({
    selector: "app-streamgraph",
    imports: [CHART],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">Listening hours by genre per month, 2025, thousands</figcaption>
            <div
                chartRoot
                [rows]="rows"
                [series]="series"
                [axes]="axes"
                timeZone="UTC"
                [format]="format"
                [insets]="insets"
                [class]="styles.root"
            >
                <svg
                    chartPlot
                    aria-label="Listening hours per month by genre, 2025, as a streamgraph"
                    aria-roledescription="streamgraph"
                    [class]="styles.plot"
                >
                    <svg:g chartSeries [class]="styles.series" />
                    <svg:g chartAxis axisId="x" [class]="styles.axis" />
                    <svg:g chartCrosshair scope="axis" [class]="styles.crosshair" />
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
                </svg>
                <div chartTooltip scope="axis" data-testid="tooltip" [class]="styles.tooltip"></div>
                <div chartLegend role="group" aria-label="Genres" [class]="styles.legend"></div>
            </div>
        </figure>
    `,
})
export default class Streamgraph {
    protected readonly styles = styles;
    protected readonly rows = rows;
    protected readonly series = series;
    protected readonly axes = axes;
    protected readonly format = format;
    protected readonly insets = insets;
}
