<script setup lang="ts">
import { useChart } from "@fragiola/charts-vue";
import { Clickable } from "#/components/atoms/clickable";
import { IDS } from "./plans";

// Shows one series and hides the others, as one step: a batch applies all of it or nothing.

const props = defineProps<{ seriesId: string }>();
const chart = useChart();

function only() {
    chart.model.run("batch", {
        commands: IDS.map((seriesId) => ({
            command:
                seriesId === props.seriesId
                    ? ("series.show" as const)
                    : ("series.hide" as const),
            payload: { seriesId },
        })),
    });
}
</script>

<template>
    <Clickable.Button
        variant="ghost"
        size="sm"
        :aria-label="`Show only ${seriesId}`"
        @click="only"
    >
        Only
    </Clickable.Button>
</template>
