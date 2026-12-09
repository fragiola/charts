<script setup lang="ts">
import { Chart } from "@fragiola/charts-vue";
import { chartFormat } from "@fragiola/charts-vue/format";
import { styles } from "./styles";

// An area over months: the fill under a line, down to zero (an area is measured from it, so the
// value axis starts there). `curve` smooths it without overshooting a point. The default series
// part draws an area as two paths: the fill, and its top edge as a line.

const signups = [
    { month: "Jan", signups: 310 },
    { month: "Feb", signups: 420 },
    { month: "Mar", signups: 390 },
    { month: "Apr", signups: 560 },
    { month: "May", signups: 640 },
    { month: "Jun", signups: 610 },
    { month: "Jul", signups: 790 },
    { month: "Aug", signups: 880 },
];
const series = [
    { kind: "area", x: "month", y: "signups", curve: "monotone" },
] as const;
const format = chartFormat({ locale: "en" });
</script>

<template>
    <figure :class="styles.figure">
        <figcaption :class="styles.caption">New accounts per month, 2025</figcaption>
        <Chart.Root :rows="signups" :series="series" :format="format" :class="styles.root">
            <Chart.Plot
                aria-label="New accounts per month, January to August 2025"
                aria-roledescription="area chart"
                :class="styles.plot"
            >
                <Chart.Gridlines axis-id="y" :line-class="styles.gridline" />
                <Chart.Series :class="styles.series" />
                <Chart.Axis axis-id="x" :class="styles.axis" />
                <Chart.Axis axis-id="y" :class="styles.axis" />
                <Chart.Crosshair :class="styles.crosshair" />
                <Chart.FocusIndicator :r="6" :class="styles.focusIndicator" />
            </Chart.Plot>
            <Chart.Tooltip data-testid="tooltip" :class="styles.tooltip" />
        </Chart.Root>
    </figure>
</template>
