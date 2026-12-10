<script setup lang="ts">
import { Chart } from "@fragiola/charts-vue";
import { chartFormat } from "@fragiola/charts-vue/format";
import { styles } from "./styles";

// A lollipop: a `rule` series stands from the value axis' zero to each value, one stem per
// category. With no slot, `Chart.Series` draws a rule series as its `Chart.Rules` under its
// `Chart.Points` (a head at each value end), so the stems and the heads are styled by their
// `data-charts-part`. The value axis reaches zero, as a bar's does.

const languages = [
    { language: "TypeScript", share: 38 },
    { language: "Python", share: 31 },
    { language: "Go", share: 14 },
    { language: "Rust", share: 12 },
    { language: "Kotlin", share: 9 },
    { language: "Swift", share: 7 },
];
const series = [{ kind: "rule", x: "language", y: "share", id: "Share" }] as const;
const format = chartFormat({ locale: "en" });
</script>

<template>
    <figure :class="styles.figure">
        <figcaption :class="styles.caption">Share of new projects by language, %</figcaption>
        <Chart.Root :rows="languages" :series="series" :format="format" :class="styles.root">
            <Chart.Plot
                aria-label="Share of new projects by language, six languages"
                aria-roledescription="lollipop chart"
                :class="styles.plot"
            >
                <Chart.Gridlines axis-id="y" :line-class="styles.gridline" />
                <Chart.Series :class="styles.series" />
                <Chart.Axis axis-id="x" :class="styles.axis" />
                <Chart.Axis axis-id="y" :class="styles.axis" />
                <Chart.FocusIndicator :r="7" :class="styles.focusIndicator" />
            </Chart.Plot>
            <Chart.Tooltip data-testid="tooltip" :class="styles.tooltip" />
        </Chart.Root>
    </figure>
</template>
