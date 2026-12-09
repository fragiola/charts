<script setup lang="ts">
import { useChart } from "@fragiola/charts-vue";
import { Clickable } from "#/components/atoms/clickable";
import { IDS } from "./plans";

const chart = useChart();

function showAll() {
    chart.model.run("batch", {
        commands: IDS.map((seriesId) => ({
            command: "series.show" as const,
            payload: { seriesId },
        })),
    });
}
</script>

<template>
    <Clickable.Button variant="outline" size="sm" @click="showAll">Show all</Clickable.Button>
</template>
