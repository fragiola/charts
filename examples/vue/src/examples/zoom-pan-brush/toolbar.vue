<script setup lang="ts">
import { type ChartState, useChart, useChartSelector } from "@fragiola/charts-vue";
import { Clickable } from "#/components/atoms/clickable";
import { format } from "../_kit/format";
import { styles } from "./styles";

// Your own controls over the chart's model: they read the viewport and the brush, and run
// commands. A button is enabled by what its command would do, so it cannot drift from it.

// stable selectors: each computed changes only when its slice of the state changes
const shownDays = (state: ChartState) => state.viewport.day;
const brushedDays = (state: ChartState) =>
    state.brush?.ranges.find((range) => range.axisId === "day")?.range;

const period = (range: readonly [number, number]) =>
    `${format.day(range[0])} to ${format.day(range[1])}`;

const chart = useChart();
const shown = useChartSelector(shownDays);
const brushed = useChartSelector(brushedDays);

// one step: every brushed axis is fitted, then the brush goes
const zoomToBrush = () =>
    chart.model.run("batch", {
        commands: [
            { command: "viewport.fit", payload: { to: "brush" } },
            { command: "brush.clear" },
        ],
    });
const resetZoom = () => chart.model.run("viewport.reset", {});
</script>

<template>
    <Clickable.Button variant="outline" size="sm" :disabled="!brushed" @click="zoomToBrush">
        Zoom to brush
    </Clickable.Button>
    <Clickable.Button variant="outline" size="sm" :disabled="!shown" @click="resetZoom">
        Reset zoom
    </Clickable.Button>
    <output data-testid="period" :class="styles.period">
        {{
            brushed
                ? `Brushed: ${period(brushed)}`
                : shown
                  ? `Showing ${period(shown)}`
                  : "Showing all of 2025"
        }}
    </output>
</template>
