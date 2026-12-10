<script setup lang="ts">
import { Chart } from "@fragiola/charts-vue";
import { chartFormat } from "@fragiola/charts-vue/format";
import { styles } from "./styles";

// A horizontal area: `orientation: "horizontal"` makes the series run along y and measure on x,
// a profile of the sea's temperature by depth. It is never inferred: the series says it. Its rows
// come in the order of y (the depth), and the depth axis is `reversed` so the surface is at the
// top. The area fills from zero degrees, the x axis' zero; its curve, the hover, the crosshair
// and the keys follow the depth (Down walks deeper).

const profile = [
    { depth: 0, temperature: 24.5 },
    { depth: 25, temperature: 24.2 },
    { depth: 50, temperature: 23 },
    { depth: 75, temperature: 20.5 },
    { depth: 100, temperature: 17.8 },
    { depth: 150, temperature: 14.6 },
    { depth: 200, temperature: 12.4 },
    { depth: 300, temperature: 10.1 },
    { depth: 400, temperature: 8.6 },
    { depth: 500, temperature: 7.4 },
    { depth: 700, temperature: 5.8 },
    { depth: 1000, temperature: 4.3 },
];
const series = [
    {
        kind: "area",
        x: "temperature",
        y: "depth",
        orientation: "horizontal",
        curve: "monotone",
        id: "Temperature",
    },
] as const;
const axes = { y: { reversed: true } } as const;
const format = chartFormat({ locale: "en" });
/** room for the depths at the start */
const insets = { start: 56 };
</script>

<template>
    <figure :class="styles.figure">
        <figcaption :class="styles.caption">Sea temperature by depth, °C over metres</figcaption>
        <Chart.Root
            :rows="profile"
            :series="series"
            :axes="axes"
            :format="format"
            :insets="insets"
            :class="styles.root"
        >
            <Chart.Plot
                aria-label="Sea temperature by depth, from the surface to 1,000 metres"
                aria-roledescription="area chart"
                :class="styles.plot"
            >
                <Chart.Gridlines axis-id="x" :line-class="styles.gridline" />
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
