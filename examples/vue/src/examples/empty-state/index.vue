<script setup lang="ts">
import { Chart } from "@fragiola/charts-vue";
import { chartFormat } from "@fragiola/charts-vue/format";
import { ref } from "vue";
import { styles } from "./styles";

// A chart whose rows come and go. With no rows it is an empty chart, not an error: `Chart.Empty`
// renders the app's message over the plot while no series has a point. When the rows arrive the
// same root draws them: nothing is remounted, and nothing here is configured twice.

const tickets = [
    { day: "Mon", tickets: 14 },
    { day: "Tue", tickets: 22 },
    { day: "Wed", tickets: 17 },
    { day: "Thu", tickets: 25 },
    { day: "Fri", tickets: 11 },
];
const none: typeof tickets = [];
const series = [{ kind: "bar", x: "day", y: "tickets" }] as const;
const format = chartFormat({ locale: "en" });

const loaded = ref(true);
</script>

<template>
    <figure :class="styles.figure">
        <div :class="styles.header">
            <figcaption :class="styles.caption">Support tickets opened this week</figcaption>
            <button type="button" :class="styles.button" @click="loaded = !loaded">
                {{ loaded ? "Clear the data" : "Load the data" }}
            </button>
        </div>
        <Chart.Root
            :rows="loaded ? tickets : none"
            :series="series"
            :format="format"
            :class="styles.root"
        >
            <Chart.Plot
                aria-label="Support tickets opened per day this week"
                aria-roledescription="bar chart"
                :class="styles.plot"
            >
                <Chart.Gridlines axis-id="y" :line-class="styles.gridline" />
                <Chart.Series :class="styles.series" />
                <Chart.Axis axis-id="x" :class="styles.axis" />
                <Chart.Axis axis-id="y" :class="styles.axis" />
                <Chart.FocusIndicator :r="6" :class="styles.focusIndicator" />
            </Chart.Plot>
            <Chart.Empty :class="styles.empty">No tickets to show yet</Chart.Empty>
            <Chart.Tooltip data-testid="tooltip" :class="styles.tooltip" />
        </Chart.Root>
    </figure>
</template>
