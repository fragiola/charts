<script setup lang="ts">
import { Chart, type ChartDocument, useChartRef } from "@fragiola/charts-vue";
import { shallowRef, watch } from "vue";
import { Clickable } from "#/components/atoms/clickable";
import { CITY_IDS, demo } from "../_kit/data";
import { format } from "../_kit/format";
import { createUndo, type Undo, type UndoSnapshot } from "../_kit/undo";
import { styles } from "./styles";

// Undo and redo, as app code. The viewport, the brush and the selection are model state, and
// every change to them is a commit the model tells its listeners about: `_kit/undo.ts` keeps the
// state before each one and goes back with the library's `restoreCommands`. What counts as a
// step is this app's policy (a whole gesture is one step; a hover or a hidden series is none),
// which is why undo is a file you copy and not a feature of the package. Zoom, pan, brush
// (Shift + drag) and click points, then undo with the buttons, or with Ctrl+Z and Ctrl+Shift+Z
// while the chart has the focus.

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

const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

const NO_HISTORY: UndoSnapshot = { canUndo: false, canRedo: false, steps: 0 };

const data = demo.temperatures();
// the chart's model, for what lives outside its root: the toolbar and the history
const chart = useChartRef();
const undo = shallowRef<Undo | null>(null);
const history = shallowRef<UndoSnapshot>(NO_HISTORY);

// one history per model: made when the chart has one, destroyed with it
watch(
    () => chart.value?.model,
    (model, _, onCleanup) => {
        if (!model) return;
        const created = createUndo(model);
        undo.value = created;
        history.value = created.getSnapshot();
        const stop = created.subscribe(() => {
            history.value = created.getSnapshot();
        });
        onCleanup(() => {
            stop();
            created.destroy();
            undo.value = null;
            history.value = NO_HISTORY;
        });
    },
    { immediate: true },
);

/** Ctrl or Command + Z undoes, with Shift it redoes: on the chart, where the focus is. */
const onKeyDown = (event: KeyboardEvent) => {
    if (!(event.ctrlKey || event.metaKey)) return;
    if (event.key.toLowerCase() !== "z") return;
    event.preventDefault();
    if (event.shiftKey) undo.value?.redo();
    else undo.value?.undo();
};
</script>

<template>
    <div :class="styles.layout">
        <div :class="styles.bar">
            <Clickable.Button
                variant="outline"
                size="sm"
                :disabled="!history.canUndo"
                @click="undo?.undo()"
            >
                Undo
            </Clickable.Button>
            <Clickable.Button
                variant="outline"
                size="sm"
                :disabled="!history.canRedo"
                @click="undo?.redo()"
            >
                Redo
            </Clickable.Button>
            <output data-testid="steps" :class="styles.steps">
                {{ history.steps }} {{ history.steps === 1 ? "step" : "steps" }} to undo
            </output>
        </div>
        <Chart.Root
            :document="DOCUMENT"
            :data="data"
            :insets="INSETS"
            :chart-ref="chart"
            data-testid="chart"
            :class="styles.root"
            @keydown="onKeyDown"
        >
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
                <Chart.Brush :class="styles.brush" />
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
                <Chart.SelectedPoints v-slot="{ point }">
                    <Chart.Point :point="point" :class="styles.selectedPoint(point.seriesId)" />
                </Chart.SelectedPoints>
                <Chart.Crosshair v-slot="crosshair">
                    <Chart.CrosshairLine :class="styles.crosshairLine" />
                    <Chart.CrosshairMarker :class="styles.crosshairMarker(crosshair)" />
                </Chart.Crosshair>
                <Chart.FocusIndicator :r="6" :class="styles.focusIndicator" />
            </Chart.Plot>
            <Chart.Tooltip
                data-testid="tooltip"
                :offset="12"
                :class="styles.tooltip"
                v-slot="{ target }"
            >
                <span :class="styles.tooltipSeries(target.seriesId)">{{ NAMES[target.seriesId] }}</span>
                <span :class="styles.tooltipDay">{{ format.day(target.x) }}</span>
                <span :class="styles.tooltipValue">{{ format.number(target.y) }} °C</span>
            </Chart.Tooltip>
            <Chart.Legend role="group" aria-label="Cities" :class="styles.legend" v-slot="{ series }">
                <Chart.LegendItem :series-id="series.id" :class="styles.legendItem">
                    <span aria-hidden="true" :class="styles.swatch(series.id)" />
                    {{ NAMES[series.id] }}
                </Chart.LegendItem>
            </Chart.Legend>
        </Chart.Root>
    </div>
</template>
