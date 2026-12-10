<script setup lang="ts">
import { useChartView } from "@fragiola/charts-vue";
import { computed } from "vue";
import { format } from "../_kit/format";
import { styles } from "./styles";

// How many points the lines are drawn from now, out of how many the store holds: the view's
// series are already downsampled, and `points` is their pixels (x and y, interleaved).

defineProps<{ total: number }>();

const view = useChartView();
const drawn = computed(() =>
    view.value.series.reduce(
        (sum, series) => sum + series.points.length / 2,
        0,
    ),
);
</script>

<template>
    <output data-testid="drawn" :data-drawn="drawn" :class="styles.drawn">
        Drawing {{ format.number(drawn) }} of {{ format.number(total) }} points
    </output>
</template>
