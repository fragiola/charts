<script setup lang="ts">
import { Chart, useChartSeries } from "@fragiola/charts-vue";
import { styles } from "./styles";

// One product line's bars, in the colour of the enclosing series (its state, from
// `useChartSeries()`).

const { state } = useChartSeries();
</script>

<template>
    <g :class="styles.series(state)">
        <Chart.Bars v-slot="{ bar }">
            <Chart.Bar :bar="bar" :class="styles.bar" />
        </Chart.Bars>
    </g>
</template>
