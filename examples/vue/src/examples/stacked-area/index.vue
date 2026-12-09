<script setup lang="ts">
import { Chart } from "@fragiola/charts-vue";
import { chartFormat } from "@fragiola/charts-vue/format";
import { demo } from "../_kit/data";
import { styles } from "./styles";

// Areas piled over dates: each series names the stack (`stack: true`), and each layer starts
// where the one under it ends. The tooltip reads every plan at the pointer's week.

const series = [
    { kind: "area", x: "week", y: "Free", stack: true },
    { kind: "area", x: "week", y: "Team", stack: true },
    { kind: "area", x: "week", y: "Business", stack: true },
] as const;
const format = chartFormat({ locale: "en", notation: "compact" });
/** room for the legend over the plot, and for the two lines of a time axis' labels under it */
const insets = { top: 40, bottom: 44 };

const rows = demo.usersRows();
</script>

<template>
    <figure :class="styles.figure">
        <figcaption :class="styles.caption">
            Active users by plan per week, first half of 2025
        </figcaption>
        <Chart.Root
            :rows="rows"
            :series="series"
            time-zone="UTC"
            :format="format"
            :insets="insets"
            :class="styles.root"
        >
            <Chart.Plot
                aria-label="Active users per week by plan, January to June 2025, stacked"
                aria-roledescription="area chart"
                :class="styles.plot"
            >
                <Chart.Gridlines axis-id="y" :line-class="styles.gridline" />
                <Chart.Series :class="styles.series" />
                <Chart.Axis axis-id="x" :class="styles.axis" />
                <Chart.Axis axis-id="y" :class="styles.axis" />
                <Chart.Crosshair scope="axis" :class="styles.crosshair" />
                <Chart.FocusIndicator :r="6" :class="styles.focusIndicator" />
            </Chart.Plot>
            <Chart.Tooltip scope="axis" data-testid="tooltip" :class="styles.tooltip" />
            <Chart.Legend reversed role="group" aria-label="Plans" :class="styles.legend" />
        </Chart.Root>
    </figure>
</template>
