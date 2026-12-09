<script setup lang="ts">
import { useChartHover } from "@fragiola/charts-vue";
import { format } from "../_kit/format";
import { NAMES } from "./names";
import { styles } from "./styles";

// A readout outside the plot, fed by the hover composable: only it renders again as the pointer
// moves.

const hover = useChartHover();
</script>

<template>
    <output data-testid="readout" :class="styles.readout">
        <template v-if="hover?.target">
            {{ `${NAMES[hover.target.seriesId]} on ${format.day(hover.target.x)}: ${format.number(hover.target.y)} MWh` }}
        </template>
        <template v-else>Hover the chart</template>
    </output>
</template>
