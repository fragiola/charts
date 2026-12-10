import { Component } from "@angular/core";
import { type Annotation, CHART } from "@fragiola/charts-angular";
// both entries are opt-in: an app that never exports or paints a canvas downloads neither
import { ChartCanvas } from "@fragiola/charts-angular/canvas";
import { chartFormat } from "@fragiola/charts-angular/format";
import { ExportButtons } from "./export-buttons";
import { styles } from "./styles";

// Export: the annotated chart as an SVG document, a PNG image and CSV text. `injectChartExport`
// binds the three exports to the enclosing root and to the painters mounted in it, so the line,
// painted on a canvas, is in the image beside the SVG layer's annotations and axes; HTML parts
// (the buttons, the tooltip) are not. The exports return a string or a `Blob`: saving it is the
// app's (`_kit/download.ts`). The CSV is the data table's rows: a time in ISO 8601 in the chart's
// zone, a number as it is, and the headers the app names.

const DAY = 86_400_000;
const start = Date.UTC(2025, 0, 6);
const visits = [
    3120, 3340, 3290, 3610, 3580, 4720, 4510, 4380, 4460, 4630, 4700, 4810,
].map((count, week) => ({ week: new Date(start + week * 7 * DAY), count }));
const series = [{ kind: "line", x: "week", y: "count", id: "Visits" }] as const;
const format = chartFormat({ locale: "en" });
/** room for the labels at the plot's right, and for the buttons above it */
const insets = { end: 64, top: 48 };

const LABELS: Record<string, string> = {
    forecast: "Forecast",
    target: "Target",
    launch: "Launch",
};

const annotations: readonly Annotation[] = [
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
    { id: "target", kind: "line", axisId: "y", value: 4500 },
    { id: "launch", kind: "point", at: { seriesId: "Visits", index: 5 } },
];

@Component({
    selector: "app-export",
    imports: [CHART, ChartCanvas, ExportButtons],
    template: `
        <figure [class]="styles.figure">
            <figcaption [class]="styles.caption">Weekly visits, early 2025, with the target and the forecast period</figcaption>
            <div
                chartRoot
                [rows]="visits"
                [series]="series"
                [annotations]="annotations"
                timeZone="UTC"
                [format]="format"
                [insets]="insets"
                [class]="styles.root"
            >
                <canvas chartCanvas></canvas>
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
                    <svg:circle chartFocusIndicator r="6" [class]="styles.focusIndicator" />
                </svg>
                <div chartTooltip data-testid="tooltip" [class]="styles.tooltip"></div>
                <div appExportButtons></div>
            </div>
        </figure>
    `,
})
export default class Export {
    protected readonly styles = styles;
    protected readonly visits = visits;
    protected readonly series = series;
    protected readonly annotations = annotations;
    protected readonly format = format;
    protected readonly insets = insets;
    protected readonly labels = LABELS;
}
