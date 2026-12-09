<script setup lang="ts">
import { useChartHoverPoints } from "@fragiola/charts-vue";
import { computed } from "vue";
import { format } from "../_kit/format";
import { styles } from "./styles";

// A series' value at the pointer's week; a dash while nothing is hovered or it is hidden.

const props = defineProps<{ seriesId: string }>();
const points = useChartHoverPoints();
const point = computed(() =>
    points.value.find((one) => one.seriesId === props.seriesId),
);
</script>

<template>
    <span :class="styles.value">{{ point ? format.number(point.y) : "–" }}</span>
</template>
