<script setup lang="ts">
import { Chart, useChartSeries } from "@fragiola/charts-vue";
import { styles } from "./styles";

// A series' bars, coloured from the series' state (the enclosing `Chart.Series` call's); hover and
// selection reach each bar as its `data-*` state.

const { state } = useChartSeries();
</script>

<template>
    <Chart.Bars v-slot="{ bar }">
        <Chart.Bar :bar="bar" :class="[styles.series(state), styles.bar]" />
    </Chart.Bars>
</template>
