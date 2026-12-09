<script setup lang="ts">
import { Chart, useChartSeries } from "@fragiola/charts-vue";
import { styles } from "./styles";

// One station's line and its readings, in the colour of the enclosing series: its state comes
// from `useChartSeries()`. Each reading is a point of its own: the line only joins them.

const { state } = useChartSeries();
</script>

<template>
    <g :class="styles.series(state)">
        <Chart.Line :class="styles.line" />
        <Chart.Points v-slot="{ point }">
            <Chart.Point :point="point" :class="styles.point" />
        </Chart.Points>
    </g>
</template>
