<script setup lang="ts">
import { type ChartState, useChart, useChartSelector } from "@fragiola/charts-vue";
import { computed } from "vue";
import { Clickable } from "#/components/atoms/clickable";
import { format } from "../_kit/format";
import { styles } from "./styles";

// Where the focus is, read from the model, and four buttons that move it. The buttons run the
// commands the keys run (`focus.previous`, `focus.next`, `focus.in`, `focus.out`): the focus is
// not the keyboard's alone, so a switch device, a voice command or an assistant can walk the chart
// the same way. `model.can` says whether a move would do anything.

const props = defineProps<{ nameOf: (seriesId: string) => string }>();

const chart = useChart();
// the two fields the focus is made of: a point wins over a series
const point = useChartSelector((state: ChartState) => state.focusedPoint);
const series = useChartSelector((state: ChartState) => state.focusedSeriesId);
const seriesId = computed(() => series.value ?? point.value?.seriesId);
const level = computed(() =>
    point.value ? "point" : seriesId.value ? "series" : "chart",
);
const text = computed(
    () =>
        `Focus: Chart${seriesId.value ? ` › ${props.nameOf(seriesId.value)}` : ""}${point.value ? ` › ${format.month(point.value.index)}` : ""}`,
);

const MOVES = [
    { command: "focus.previous", label: "Previous" },
    { command: "focus.next", label: "Next" },
    { command: "focus.in", label: "In" },
    { command: "focus.out", label: "Out" },
] as const;
// whether each move would do anything, asked again whenever the chart's state changes
const state = useChartSelector((value: ChartState) => value);
const can = computed(() => {
    void state.value;
    return MOVES.map(({ command }) => chart.model.can(command, {}));
});
</script>

<template>
    <div :class="styles.path">
        <output data-testid="focus-path" :data-level="level" :class="styles.pathText">
            {{ text }}
        </output>
        <Clickable.Button
            v-for="(move, index) in MOVES"
            :key="move.command"
            variant="outline"
            size="sm"
            :disabled="!can[index]"
            @click="chart.model.run(move.command, {})"
        >
            {{ move.label }}
        </Clickable.Button>
    </div>
</template>
