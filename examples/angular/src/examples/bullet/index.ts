import { Component } from "@angular/core";
import { type Annotation, CHART } from "@fragiola/charts-angular";
import { chartFormat } from "@fragiola/charts-angular/format";
import { styles } from "./styles";

// A bullet chart, as a recipe: three pieces the library already has. Each result is a
// horizontal bar (the category field is the series' y). The poor, fair and good ranges behind
// the bars are band annotations on the value axis, drawn under the series; their `extent: true`
// takes the axis to the end of the good range (`extents="data"`). Each target is a `rule`
// series whose base is its value: a segment of no length, with a cap across it
// (`[chartRule]="rule" cap="24"`) that reads as the target's tick.

const results = [
    { channel: "Search", signups: 31, target: 35 },
    { channel: "Referral", signups: 24, target: 20 },
    { channel: "Social", signups: 12, target: 18 },
    { channel: "Email", signups: 41, target: 38 },
];
const series = [
    { kind: "bar", x: "signups", y: "channel", id: "Signups" },
    { kind: "rule", x: "target", y: "channel", base: "target", id: "Target" },
] as const;
const format = chartFormat({ locale: "en" });
/** the channel names are longer than a number: more room at the start */
const insets = { start: 72 };

const ranges: readonly Annotation[] = [
    { id: "poor", kind: "band", ranges: [{ axisId: "x", range: [0, 15] }] },
    { id: "fair", kind: "band", ranges: [{ axisId: "x", range: [15, 30] }] },
    {
        id: "good",
        kind: "band",
        ranges: [{ axisId: "x", range: [30, 50] }],
        extent: true,
    },
];

@Component({
    selector: "app-bullet",
    imports: [CHART],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">Signups by channel this month against their targets, thousands</figcaption>
            <div
                chartRoot
                [rows]="results"
                [series]="series"
                [annotations]="ranges"
                extents="data"
                [format]="format"
                [insets]="insets"
                [height]="280"
                [class]="styles.root"
            >
                <svg
                    chartPlot
                    aria-label="Signups by channel this month, each against its target, over poor, fair and good ranges"
                    aria-roledescription="bullet chart"
                    [class]="styles.plot"
                >
                    <svg:g chartAnnotations kind="band">
                        <svg:rect *chartAnnotationsTemplate="let annotation" [chartAnnotation]="annotation" [class]="styles.range" />
                    </svg:g>
                    <svg:g chartSeries [class]="styles.series">
                        <ng-template chartSeriesTemplate let-series>
                            @if (series.kind === "rule") {
                                <svg:path *chartRules="let rule" [chartRule]="rule" cap="24" />
                            } @else {
                                <svg:rect *chartBars="let bar" [chartBar]="bar" />
                            }
                        </ng-template>
                    </svg:g>
                    <svg:g chartAxis axisId="x" [class]="styles.axis" />
                    <svg:g chartAxis axisId="y" [class]="styles.axis" />
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
                </svg>
                <div chartTooltip scope="axis" data-testid="tooltip" [class]="styles.tooltip"></div>
            </div>
        </figure>
    `,
})
export default class Bullet {
    protected readonly styles = styles;
    protected readonly results = results;
    protected readonly series = series;
    protected readonly format = format;
    protected readonly insets = insets;
    protected readonly ranges = ranges;
}
