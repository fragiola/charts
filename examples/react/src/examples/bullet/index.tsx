"use client";

import {
    type Annotation,
    type AnnotationView,
    Chart,
    type SeriesView,
} from "@fragiola/charts-react";
import { chartFormat } from "@fragiola/charts-react/format";
import { styles } from "./styles";

// A bullet chart, as a recipe: three pieces the library already has. Each result is a
// horizontal bar (the category field is the series' y). The poor, fair and good ranges behind
// the bars are band annotations on the value axis, drawn under the series; their `extent: true`
// takes the axis to the end of the good range (`extents="data"`). Each target is a `rule`
// series whose base is its value: a segment of no length, with a cap across it
// (`<Chart.Rules cap>`) that reads as the target's tick.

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

// Renderers live outside the component: a stable function re-renders only what changed.
const drawRange = (annotation: AnnotationView) => (
    <Chart.Annotation annotation={annotation} className={styles.range} />
);
const drawSeries = (view: SeriesView) =>
    view.kind === "rule" ? <Chart.Rules cap={24} /> : <Chart.Bars />;

export default function Bullet() {
    return (
        <figure className={styles.figure}>
            <figcaption className={styles.caption}>
                Signups by channel this month against their targets, thousands
            </figcaption>
            <Chart.Root
                rows={results}
                series={series}
                annotations={ranges}
                extents="data"
                format={format}
                insets={insets}
                height={280}
                className={styles.root}
            >
                <Chart.Plot
                    aria-label="Signups by channel this month, each against its target, over poor, fair and good ranges"
                    aria-roledescription="bullet chart"
                    className={styles.plot}
                >
                    <Chart.Annotations kind="band">
                        {drawRange}
                    </Chart.Annotations>
                    <Chart.Series className={styles.series}>
                        {drawSeries}
                    </Chart.Series>
                    <Chart.Axis axisId="x" className={styles.axis} />
                    <Chart.Axis axisId="y" className={styles.axis} />
                    <Chart.FocusIndicator
                        r={6}
                        className={styles.focusIndicator}
                    />
                </Chart.Plot>
                <Chart.Tooltip
                    scope="axis"
                    data-testid="tooltip"
                    className={styles.tooltip}
                />
            </Chart.Root>
        </figure>
    );
}
