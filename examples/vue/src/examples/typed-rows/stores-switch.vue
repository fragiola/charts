<script setup lang="ts">
import { useChart, useChartLegendItem } from "@fragiola/charts-vue";
import { Clickable } from "#/components/atoms/clickable";
import type { Types } from "./chart";

// A composable with the registry: its argument is checked, and so is the command's payload.

const chart = useChart<Types>();
const { state } = useChartLegendItem<Types>("stores");
</script>

<template>
    <Clickable.Button
        variant="outline"
        size="sm"
        :aria-pressed="!state.hidden"
        @click="chart.model.run('series.toggle', { seriesId: 'stores' })"
    >
        Show the stores
    </Clickable.Button>
</template>
