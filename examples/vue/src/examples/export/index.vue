<script setup lang="ts">
import type { Annotation } from "@fragiola/charts-vue";
import { Chart } from "@fragiola/charts-vue";
// both entries are opt-in: an app that never exports or paints a canvas downloads neither
import { ChartCanvas } from "@fragiola/charts-vue/canvas";
import { chartFormat } from "@fragiola/charts-vue/format";
import ExportButtons from "./export-buttons.vue";
import { styles } from "./styles";

// Export: the annotated chart as an SVG document, a PNG image and CSV text. `useChartExport`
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
</script>

<template>
    <figure :class="styles.figure">
        <figcaption :class="styles.caption">
            Weekly visits, early 2025, with the target and the forecast period
        </figcaption>
        <Chart.Root
            :rows="visits"
            :series="series"
            :annotations="annotations"
            time-zone="UTC"
            :format="format"
            :insets="insets"
            :class="styles.root"
        >
            <ChartCanvas />
            <Chart.Plot
                aria-label="Weekly visits from January to March 2025, against a target, with a launch in February"
                aria-roledescription="line chart"
                :class="styles.plot"
            >
                <Chart.Gridlines axis-id="y" :line-class="styles.gridline" />
                <Chart.Annotations
                    v-for="kind in ['band', 'line', 'point'] as const"
                    :key="kind"
                    :kind="kind"
                    v-slot="{ annotation }"
                >
                    <g :class="styles.annotation">
                        <Chart.Annotation :annotation="annotation" />
                        <text
                            :x="annotation.label.x"
                            :y="annotation.label.y"
                            :class="styles.label"
                            :data-label="annotation.kind"
                        >{{ LABELS[annotation.annotationId] }}</text>
                    </g>
                </Chart.Annotations>
                <Chart.Axis axis-id="x" :class="styles.axis" />
                <Chart.Axis axis-id="y" :class="styles.axis" />
                <Chart.FocusIndicator :r="6" :class="styles.focusIndicator" />
            </Chart.Plot>
            <Chart.Tooltip data-testid="tooltip" :class="styles.tooltip" />
            <ExportButtons />
        </Chart.Root>
    </figure>
</template>
