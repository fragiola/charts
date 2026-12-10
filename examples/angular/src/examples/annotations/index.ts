import { Component, computed, signal } from "@angular/core";
import { type Annotation, CHART } from "@fragiola/charts-angular";
import { chartFormat } from "@fragiola/charts-angular/format";
import { styles } from "./styles";

// Annotations: a target line, a forecast band and a note at a point. They are the chart's
// document state (`annotation.add`, `.set`, `.remove`), given here through the root's
// `[annotations]` input: the core places each one in pixels from the axes (a zoom or a pan moves
// them, no layout), and `[chartAnnotations]` draws a bare shape per annotation, or the app's
// `*chartAnnotationsTemplate` per annotation. The words are the app's: each label is an SVG
// `text` at the annotation's `label` anchor. The target says `extent: true`, so the value axis
// reaches it when it is raised over the data (`extents="data"`: the axes follow the data and the
// annotations). The band goes under the line, the target and the note over it.

const DAY = 86_400_000;
const start = Date.UTC(2025, 0, 6);
const visits = [
    3120, 3340, 3290, 3610, 3580, 4720, 4510, 4380, 4460, 4630, 4700, 4810,
].map((count, week) => ({ week: new Date(start + week * 7 * DAY), count }));
const series = [{ kind: "line", x: "week", y: "count", id: "Visits" }] as const;
const format = chartFormat({ locale: "en" });
/** room for the labels at the plot's right */
const insets = { end: 64, top: 24, bottom: 44 };

const LABELS: Record<string, string> = {
    forecast: "Forecast",
    target: "Target",
    launch: "Launch",
};

const annotationsWith = (target: number): readonly Annotation[] => [
    {
        id: "forecast",
        kind: "band",
        ranges: [
            {
                axisId: "x",
                range: [start + 8.5 * 7 * DAY, start + 11 * 7 * DAY],
            },
        ],
    },
    { id: "target", kind: "line", axisId: "y", value: target, extent: true },
    { id: "launch", kind: "point", at: { seriesId: "Visits", index: 5 } },
];

@Component({
    selector: "app-annotations",
    imports: [CHART],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">Weekly visits, early 2025, with the target and the forecast period</figcaption>
            <div
                chartRoot
                [rows]="visits"
                [series]="series"
                [annotations]="annotations()"
                extents="data"
                timeZone="UTC"
                [format]="format"
                [insets]="insets"
                [class]="styles.root"
            >
                <svg
                    chartPlot
                    aria-label="Weekly visits from January to March 2025, against a target, with a launch in February"
                    aria-roledescription="line chart"
                    [class]="styles.plot"
                >
                    <svg:g chartGridlines axisId="y" [lineClass]="styles.gridline" />
                    <svg:g chartAnnotations kind="band">
                        <svg:g *chartAnnotationsTemplate="let annotation" [class]="styles.annotation">
                            <svg:rect [chartAnnotation]="annotation" />
                            <svg:text
                                [attr.x]="annotation.label.x"
                                [attr.y]="annotation.label.y"
                                [class]="styles.label"
                                [attr.data-label]="annotation.kind"
                            >{{ labels[annotation.annotationId] }}</svg:text>
                        </svg:g>
                    </svg:g>
                    <svg:g chartSeries [class]="styles.series" />
                    <svg:g chartAnnotations kind="line">
                        <svg:g *chartAnnotationsTemplate="let annotation" [class]="styles.annotation">
                            <svg:line [chartAnnotation]="annotation" />
                            <svg:text
                                [attr.x]="annotation.label.x"
                                [attr.y]="annotation.label.y"
                                [class]="styles.label"
                                [attr.data-label]="annotation.kind"
                            >{{ labels[annotation.annotationId] }}</svg:text>
                        </svg:g>
                    </svg:g>
                    <svg:g chartAnnotations kind="point">
                        <svg:g *chartAnnotationsTemplate="let annotation" [class]="styles.annotation">
                            <svg:circle [chartAnnotation]="annotation" />
                            <svg:text
                                [attr.x]="annotation.label.x"
                                [attr.y]="annotation.label.y"
                                [class]="styles.label"
                                [attr.data-label]="annotation.kind"
                            >{{ labels[annotation.annotationId] }}</svg:text>
                        </svg:g>
                    </svg:g>
                    <svg:g chartAxis axisId="x" [class]="styles.axis" />
                    <svg:g chartAxis axisId="y" [class]="styles.axis" />
                    <svg:rect chartFocusIndicator [class]="styles.focusIndicator" />
                    <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
                </svg>
                <div chartTooltip data-testid="tooltip" [class]="styles.tooltip"></div>
            </div>
            <button
                type="button"
                [class]="styles.button"
                [attr.aria-pressed]="target() > 4500"
                (click)="target.set(target() > 4500 ? 4500 : 6000)"
            >
                Raise the target
            </button>
        </figure>
    `,
})
export default class Annotations {
    protected readonly styles = styles;
    protected readonly visits = visits;
    protected readonly series = series;
    protected readonly format = format;
    protected readonly insets = insets;
    protected readonly labels = LABELS;
    protected readonly target = signal(4500);
    protected readonly annotations = computed(() =>
        annotationsWith(this.target()),
    );
}
