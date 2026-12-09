<script setup lang="ts">
import {
    type ChartState,
    pointsInBrush,
    useChart,
    useChartSelector,
} from "@fragiola/charts-vue";
import { watch } from "vue";
import { Clickable } from "#/components/atoms/clickable";
import { format } from "../_kit/format";
import { styles } from "./styles";

// Selects the brushed points while there is a brush, and says how many are selected.

const brushOf = (state: ChartState) => state.brush;
const selectedCount = (state: ChartState) => state.selection.length;

const chart = useChart();
const brush = useChartSelector(brushOf);
const count = useChartSelector(selectedCount);

// after the change, never inside a model listener: one `selection.set` per brush change
watch(brush, (next) => {
    if (!next) return;
    chart.model.run("selection.set", {
        points: pointsInBrush(
            chart.model.get("chart-state"),
            chart.data,
            next,
        ),
    });
});

const clear = () =>
    chart.model.run("batch", {
        commands: [{ command: "brush.clear" }, { command: "selection.clear" }],
    });
</script>

<template>
    <div :class="styles.bar">
        <output data-testid="selected" :class="styles.count">
            {{
                count === 0
                    ? "Drag over the points to select them"
                    : `${format.number(count)} people selected`
            }}
        </output>
        <Clickable.Button
            variant="outline"
            size="sm"
            :disabled="count === 0 && !brush"
            @click="clear"
        >
            Clear the selection
        </Clickable.Button>
    </div>
</template>
