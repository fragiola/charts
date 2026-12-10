<script setup lang="ts">
import { useChartSummary } from "@fragiola/charts-vue";
import { computed } from "vue";
import { format } from "../_kit/format";
import { styles } from "./styles";

// The summary's facts, written from the chart's own data: `useChartSummary()` gives counts, kinds
// and extents, never a sentence. It follows the chart (hide a city in the legend and it says one
// line), and the plot's `aria-describedby` points at it beside the paragraph above.

defineProps<{ id: string }>();

const summary = useChartSummary();
const extentOf = (axisId: string) =>
    summary.value.axes.find((axis) => axis.axisId === axisId)?.extent;
const text = computed(() => {
    const days = extentOf("day");
    const degrees = extentOf("temperature");
    const { shown, points } = summary.value;
    return [
        `${shown} ${shown === 1 ? "line" : "lines"}, ${format.number(points)} points`,
        days ? `, from ${format.day(days[0])} to ${format.day(days[1])}` : "",
        degrees
            ? `, between ${format.number(degrees[0])} and ${format.number(degrees[1])} degrees`
            : "",
        ".",
    ].join("");
});
</script>

<template>
    <p :id="id" :class="styles.summary">{{ text }}</p>
</template>
