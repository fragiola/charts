<script setup lang="ts">
import { useChartLegendItem } from "@fragiola/charts-vue";
import { NAMES } from "./names";
import { styles } from "./styles";

// A legend entry built on the composable: your own button, with the part's props and state.

const props = defineProps<{ seriesId: string }>();
const { state, props: own } = useChartLegendItem(() => props.seriesId);
</script>

<template>
    <button v-bind="own" type="button" :class="styles.legendSwitch">
        <svg aria-hidden="true" viewBox="0 0 20 8" :class="styles.swatch(seriesId)">
            <line :x1="1" :x2="19" :y1="4" :y2="4" :class="styles.swatchLine(seriesId)" />
        </svg>
        {{ NAMES[seriesId] }}
        <span :class="styles.legendState">{{ state.hidden ? "off" : "on" }}</span>
    </button>
</template>
