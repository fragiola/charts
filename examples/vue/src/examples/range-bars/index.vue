<script setup lang="ts">
import { Chart } from "@fragiola/charts-vue";
import { chartFormat } from "@fragiola/charts-vue/format";
import { styles } from "./styles";

// Floating bars on a time axis: each task is a bar from its start (`base`) to its end (`x`, the
// field a horizontal bar measures). The string field is the series' `y`, so the tasks run down
// the chart, top-down in the rows' order. Both fields are dates, so the value axis is a time axis
// spanning the earliest start and the latest end. The tooltip writes the end and the start.

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);
const tasks = [
    { task: "Research", start: day("2025-03-03"), end: day("2025-03-14") },
    { task: "Design", start: day("2025-03-10"), end: day("2025-03-28") },
    { task: "Build", start: day("2025-03-24"), end: day("2025-04-25") },
    { task: "Test", start: day("2025-04-14"), end: day("2025-05-02") },
    { task: "Launch", start: day("2025-05-01"), end: day("2025-05-09") },
];
const series = [
    { kind: "bar", x: "end", base: "start", y: "task", id: "Schedule" },
] as const;
const format = chartFormat({ locale: "en" });
/** room for the task names at the start, and for the two lines of a time axis' labels under it */
const insets = { start: 72, bottom: 44 };
</script>

<template>
    <figure :class="styles.figure">
        <figcaption :class="styles.caption">Project schedule, spring 2025</figcaption>
        <Chart.Root
            :rows="tasks"
            :series="series"
            time-zone="UTC"
            :format="format"
            :insets="insets"
            :height="300"
            :class="styles.root"
        >
            <Chart.Plot
                aria-label="Project schedule: five tasks from March to May 2025"
                aria-roledescription="range bar chart"
                :class="styles.plot"
            >
                <Chart.Gridlines axis-id="x" :line-class="styles.gridline" />
                <Chart.Series :class="styles.series" />
                <Chart.Axis axis-id="x" :class="styles.axis" />
                <Chart.Axis axis-id="y" :class="styles.axis" />
                <Chart.FocusIndicator :r="6" :class="styles.focusIndicator" />
            </Chart.Plot>
            <Chart.Tooltip data-testid="tooltip" :class="styles.tooltip" />
        </Chart.Root>
    </figure>
</template>
