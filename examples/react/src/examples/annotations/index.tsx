"use client";

import {
    type Annotation,
    type AnnotationView,
    Chart,
} from "@fragiola/charts-react";
import { chartFormat } from "@fragiola/charts-react/format";
import { useState } from "react";
import { styles } from "./styles";

// Annotations: a target line, a forecast band and a note at a point. They are the chart's
// document state (`annotation.add`, `.set`, `.remove`), given here through the root's
// `annotations` prop: the core places each one in pixels from the axes (a zoom or a pan moves
// them, no layout), and `Chart.Annotations` draws a bare shape per annotation. The words are the
// app's: each label is an SVG `text` at the annotation's `label` anchor. The target says
// `extent: true`, so the value axis reaches it when it is raised over the data (`extents="data"`:
// the axes follow the data and the annotations). The band goes under the line, the target and the note over it.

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

export default function Annotations() {
    const [target, setTarget] = useState(4500);
    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                Weekly visits, early 2025, with the target and the forecast
                period
            </figcaption>
            <Chart.Root
                rows={visits}
                series={series}
                annotations={annotationsWith(target)}
                extents="data"
                timeZone="UTC"
                format={format}
                insets={insets}
                className={styles.root}
            >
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
                    <Chart.Series className={styles.series} />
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
            </Chart.Root>
            <button
                type="button"
                className={styles.button}
                aria-pressed={target > 4500}
                onClick={() => setTarget(target > 4500 ? 4500 : 6000)}
            >
                Raise the target
            </button>
        </figure>
    );
}
