"use client";

import {
    type Annotation,
    type AnnotationView,
    Chart,
} from "@fragiola/charts-react";
// both entries are opt-in: an app that never exports or paints a canvas downloads neither
import { ChartCanvas } from "@fragiola/charts-react/canvas";
import { type CsvColumn, useChartExport } from "@fragiola/charts-react/export";
import { chartFormat } from "@fragiola/charts-react/format";
import { backgroundOf, download } from "../_kit/download";
import { styles } from "./styles";

// Export: the annotated chart as an SVG document, a PNG image and CSV text. `useChartExport`
// binds the three exports to the enclosing root and to the painters mounted in it, so the line,
// painted on a canvas, is in the image beside the SVG layer's annotations and axes; HTML parts
// (these buttons, the tooltip) are not. The exports return a string or a `Blob`: saving it is
// the app's (`_kit/download.ts`). The CSV is the data table's rows: a time in ISO 8601 in the
// chart's zone, a number as it is, and the headers the app names.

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

/** The CSV's headers: the app's words for its columns. */
const header = (column: CsvColumn) =>
    column.seriesId === undefined ? "Week" : column.seriesId;

// Renderers live outside the component: a stable function re-renders only what changed.
const drawAnnotation = (annotation: AnnotationView) => (
    <g className={styles.annotation}>
        <Chart.Annotation annotation={annotation} />
        <text
            x={annotation.label.x}
            y={annotation.label.y}
            className={styles.label}
            data-label={annotation.kind}
        >
            {LABELS[annotation.annotationId]}
        </text>
    </g>
);

/** The three buttons: inside the root, where `useChartExport` finds the chart. */
function ExportButtons() {
    const exports = useChartExport();
    return (
        <div className={styles.toolbar}>
            <button
                type="button"
                className={styles.button}
                onClick={async () =>
                    download(await exports.svg(), "visits.svg", "image/svg+xml")
                }
            >
                SVG
            </button>
            <button
                type="button"
                className={styles.button}
                onClick={async (event) => {
                    const background = backgroundOf(event.currentTarget);
                    const png = await exports.png({
                        pixelRatio: 2,
                        ...(background ? { background } : {}),
                    });
                    download(png, "visits.png");
                }}
            >
                PNG
            </button>
            <button
                type="button"
                className={styles.button}
                onClick={() =>
                    download(exports.csv({ header }), "visits.csv", "text/csv")
                }
            >
                CSV
            </button>
        </div>
    );
}

export default function Export() {
    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                Weekly visits, early 2025, with the target and the forecast
                period
            </figcaption>
            <Chart.Root
                rows={visits}
                series={series}
                annotations={annotations}
                timeZone="UTC"
                format={format}
                insets={insets}
                className={styles.root}
            >
                <ChartCanvas />
                <Chart.Plot
                    aria-label="Weekly visits from January to March 2025, against a target, with a launch in February"
                    aria-roledescription="line chart"
                    className={styles.plot}
                >
                    <Chart.Gridlines
                        axisId="y"
                        lineClassName={styles.gridline}
                    />
                    <Chart.Annotations kind="band">
                        {drawAnnotation}
                    </Chart.Annotations>
                    <Chart.Annotations kind="line">
                        {drawAnnotation}
                    </Chart.Annotations>
                    <Chart.Annotations kind="point">
                        {drawAnnotation}
                    </Chart.Annotations>
                    <Chart.Axis axisId="x" className={styles.axis} />
                    <Chart.Axis axisId="y" className={styles.axis} />
                    <Chart.FocusIndicator
                        r={6}
                        className={styles.focusIndicator}
                    />
                </Chart.Plot>
                <Chart.Tooltip
                    data-testid="tooltip"
                    className={styles.tooltip}
                />
                <ExportButtons />
            </Chart.Root>
        </figure>
    );
}
