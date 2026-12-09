<script setup lang="ts">
import {
    Chart,
    type ChartBrushHandleState,
    type ChartBrushState,
    type ChartDocument,
} from "@fragiola/charts-vue";
import { ref } from "vue";
import { SegmentedControl } from "#/components/ui/segmented-control";
import { CITY_IDS, demo } from "../_kit/data";
import { format } from "../_kit/format";
import { styles } from "./styles";
import Toolbar from "./toolbar.vue";

// Zoom, pan and brush. The plot turns the wheel, a drag and a pinch into viewport commands; the
// brush only marks a period, and what happens there is the app's: here a button zooms to it
// (`viewport.fit` with `to: "brush"`). The brush's two ends are `Chart.BrushHandle`s: draggable,
// and a slider each for the keyboard, named and worded by the app. The brushed period itself
// drags to move it, and is a slider too (`focusable`). A plain drag pans and Shift + drag
// brushes; the switch swaps the two (`drag-action`).

type DragAction = "pan" | "brush";

const NAMES: Record<string, string> = { lisbon: "Lisbon", porto: "Porto" };

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "day", dimension: "x", scale: "time", timeZone: "UTC" },
        { id: "temperature", dimension: "y", scale: "linear", nice: true },
    ],
    series: CITY_IDS.map((id) => ({
        id,
        kind: "line" as const,
        xAxisId: "day",
        yAxisId: "temperature",
    })),
};

const INSETS = { top: 16, bottom: 32, start: 48, end: 16 };

/** What a screen reader says for a handle's value: the day, not its milliseconds. */
const handleDay = (state: ChartBrushHandleState) => format.day(state.value);

/** And for the brushed period as a whole: its first and last days. */
const periodDays = (state: ChartBrushState) => {
    const range = state.view.ranges[0]?.range;
    return range ? `${format.day(range[0])} to ${format.day(range[1])}` : "";
};

const data = demo.temperatures();
const dragAction = ref<DragAction>("pan");
const setDragAction = (value: unknown) => {
    if (value) dragAction.value = value as DragAction;
};
</script>

<template>
    <!-- `drag-action`: what a plain drag does; Shift + drag does the other -->
    <Chart.Root
        :document="DOCUMENT"
        :data="data"
        :insets="INSETS"
        :drag-action="dragAction"
        data-testid="chart"
        :class="styles.root"
    >
        <div :class="styles.bar">
            <SegmentedControl.Root aria-label="A drag" :model-value="dragAction" @update:model-value="setDragAction">
                <SegmentedControl.Item value="pan">Drag pans</SegmentedControl.Item>
                <SegmentedControl.Item value="brush">Drag brushes</SegmentedControl.Item>
            </SegmentedControl.Root>
            <!-- inside the root, where `useChart` finds the model -->
            <Toolbar />
        </div>
        <div :class="styles.frame">
            <Chart.Plot
                aria-label="Daily mean temperature, Lisbon and Porto, 2025"
                aria-roledescription="line chart"
                :class="styles.plot"
            >
                <Chart.Gridlines axis-id="temperature" :line-class="styles.gridline" />
                <Chart.Series>
                    <Chart.Line>
                        <template #render="{ props, state }">
                            <path v-bind="props" :class="[styles.series(state), styles.line]" />
                        </template>
                    </Chart.Line>
                </Chart.Series>
                <Chart.Axis axis-id="day">
                    <Chart.AxisTicks v-slot="{ tick, axis }">
                        <Chart.AxisTick :tick="tick">
                            <line :y2="5" :class="styles.tickMark" />
                            <text :y="20" text-anchor="middle" :class="styles.tickLabel">
                                {{ format.tick(tick.value, axis.interval) }}
                            </text>
                        </Chart.AxisTick>
                    </Chart.AxisTicks>
                </Chart.Axis>
                <Chart.Axis axis-id="temperature">
                    <Chart.AxisTicks v-slot="{ tick }">
                        <Chart.AxisTick :tick="tick">
                            <text :x="-8" dy="0.32em" text-anchor="end" :class="styles.tickLabel">
                                {{ format.number(tick.value) }}°
                            </text>
                        </Chart.AxisTick>
                    </Chart.AxisTicks>
                </Chart.Axis>
                <Chart.Brush
                    focusable
                    aria-label="Brushed period"
                    :value-text="periodDays"
                    :class="styles.brush"
                />
                <Chart.BrushHandle
                    edge="start"
                    aria-label="Brushed period, first day"
                    :value-text="handleDay"
                    :class="styles.brushHandle"
                />
                <Chart.BrushHandle
                    edge="end"
                    aria-label="Brushed period, last day"
                    :value-text="handleDay"
                    :class="styles.brushHandle"
                />
                <Chart.Crosshair v-slot="crosshair">
                    <Chart.CrosshairLine :class="styles.crosshairLine" />
                    <Chart.CrosshairMarker :class="styles.crosshairMarker(crosshair)" />
                </Chart.Crosshair>
                <Chart.FocusIndicator :r="6" :class="styles.focusIndicator" />
            </Chart.Plot>
            <Chart.Tooltip data-testid="tooltip" :offset="12" :class="styles.tooltip" v-slot="{ target }">
                <span :class="styles.tooltipSeries(target.seriesId)">{{ NAMES[target.seriesId] }}</span>
                <span :class="styles.tooltipDay">{{ format.day(target.x) }}</span>
                <span :class="styles.tooltipValue">{{ format.number(target.y) }} °C</span>
            </Chart.Tooltip>
        </div>
    </Chart.Root>
</template>
