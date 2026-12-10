<script setup lang="ts">
import { Chart } from "@fragiola/charts-vue";
import { chartFormat } from "@fragiola/charts-vue/format";
import { styles } from "./styles";

// A line chart from an array of objects. The rows and one series are all the chart is told: the
// scales, the axes (`"x"` and `"y"`), the domains and the ticks are inferred, the tick labels and
// the tooltip's values are `Intl`'s, and the colours are the CSS's. Every part is the same part
// the composed examples use, drawing its default structure because it has no slot.

const sales = [
    { month: "Jan", revenue: 42 },
    { month: "Feb", revenue: 48 },
    { month: "Mar", revenue: 45 },
    { month: "Apr", revenue: 57 },
    { month: "May", revenue: 63 },
    { month: "Jun", revenue: 61 },
    { month: "Jul", revenue: 72 },
    { month: "Aug", revenue: 69 },
    { month: "Sep", revenue: 78 },
    { month: "Oct", revenue: 84 },
    { month: "Nov", revenue: 81 },
    { month: "Dec", revenue: 93 },
];
const series = [{ kind: "line", x: "month", y: "revenue" }] as const;
const format = chartFormat({ locale: "en" });
</script>

<template>
    <figure :class="styles.figure">
        <figcaption :class="styles.caption">
            Revenue per month in 2025, thousands of dollars
        </figcaption>
        <Chart.Root
            :rows="sales"
            :series="series"
            :format="format"
            :aspect="2"
            :class="styles.root"
        >
            <Chart.Plot
                aria-label="Revenue per month in 2025"
                aria-roledescription="line chart"
                :class="styles.plot"
            >
                <Chart.Gridlines axis-id="y" :line-class="styles.gridline" />
                <Chart.Series :class="styles.series" />
                <Chart.Axis axis-id="x" :class="styles.axis" />
                <Chart.Axis axis-id="y" :class="styles.axis" />
                <Chart.Crosshair :class="styles.crosshair" />
                <Chart.FocusIndicator :r="6" :class="styles.focusIndicator" />
            </Chart.Plot>
            <Chart.Tooltip :class="styles.tooltip" />
        </Chart.Root>
    </figure>
</template>
