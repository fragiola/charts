<script setup lang="ts">
import { Chart } from "@fragiola/charts-vue";
import { chartFormat } from "@fragiola/charts-vue/format";
import { styles } from "./styles";

// Horizontal bars: the string field is the series' `y`, so the bands run down the chart and the
// bars grow along x. A band y axis reads top-down: the first row (Brazil) is the top bar, as in
// the rows and in the data table (`reversed: true` on the axis would turn it bottom-up). The keys
// follow: Down and Up walk the countries, Right and Left move across series. Nothing else
// changes: the same parts, the gridlines on the value axis.

const visits = [
    { country: "Brazil", visits: 4210 },
    { country: "Portugal", visits: 3180 },
    { country: "Germany", visits: 2740 },
    { country: "Japan", visits: 1960 },
    { country: "Canada", visits: 1320 },
    { country: "Kenya", visits: 870 },
];
const series = [{ kind: "bar", x: "visits", y: "country" }] as const;
const format = chartFormat({ locale: "en" });
/** the country names are longer than a number: more room at the start */
const insets = { start: 72 };
</script>

<template>
    <figure :class="styles.figure">
        <figcaption :class="styles.caption">Visits by country, last 30 days</figcaption>
        <Chart.Root
            :rows="visits"
            :series="series"
            :format="format"
            :insets="insets"
            :height="300"
            :class="styles.root"
        >
            <Chart.Plot
                aria-label="Visits by country in the last 30 days"
                aria-roledescription="bar chart"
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
