<script setup lang="ts">
import { Chart } from "@fragiola/charts-vue";
import { chartFormat } from "@fragiola/charts-vue/format";
import { styles } from "./styles";

// Bars side by side: a string field is a band axis, one band per row, and the bar series that
// share it sit beside each other in each band. The value axis starts at zero because bars are
// measured from it. The tooltip lists the three bars of the quarter under the pointer.

const sales = [
    { quarter: "Q1", Core: 120, Cloud: 64, Support: 38 },
    { quarter: "Q2", Core: 132, Cloud: 81, Support: 41 },
    { quarter: "Q3", Core: 128, Cloud: 97, Support: 47 },
    { quarter: "Q4", Core: 151, Cloud: 118, Support: 52 },
];
const series = [
    { kind: "bar", x: "quarter", y: "Core" },
    { kind: "bar", x: "quarter", y: "Cloud" },
    { kind: "bar", x: "quarter", y: "Support" },
] as const;
const format = chartFormat({ locale: "en" });
/** room for the legend over the plot */
const insets = { top: 40 };
</script>

<template>
    <figure :class="styles.figure">
        <figcaption :class="styles.caption">
            Revenue by product line per quarter of 2025, thousands of dollars
        </figcaption>
        <Chart.Root
            :rows="sales"
            :series="series"
            :format="format"
            :insets="insets"
            :class="styles.root"
        >
            <Chart.Plot
                aria-label="Revenue per quarter of 2025 for the Core, Cloud and Support lines"
                aria-roledescription="bar chart"
                :class="styles.plot"
            >
                <Chart.Gridlines axis-id="y" :line-class="styles.gridline" />
                <Chart.Series :class="styles.series" />
                <Chart.Axis axis-id="x" :class="styles.axis" />
                <Chart.Axis axis-id="y" :class="styles.axis" />
                <Chart.FocusIndicator :r="6" :class="styles.focusIndicator" />
            </Chart.Plot>
            <Chart.Tooltip scope="axis" data-testid="tooltip" :class="styles.tooltip" />
            <Chart.Legend role="group" aria-label="Product lines" :class="styles.legend" />
        </Chart.Root>
    </figure>
</template>
