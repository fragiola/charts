<script setup lang="ts">
import { Chart, type ChartDocument, useChartRef } from "@fragiola/charts-vue";
import { shallowRef, watchEffect } from "vue";
import { Clickable } from "#/components/atoms/clickable";
import { CITY_IDS, demo } from "../_kit/data";
import { format } from "../_kit/format";
import { answer, type Exchange, keepOneVisible, REQUESTS } from "./assistant";
import { styles } from "./styles";
import Transcript from "./transcript.vue";

// An assistant driving the chart by JSON. There is no network and no API key here: the
// "assistant" is a script (`assistant.ts`) that answers each request with the tool calls a model
// would write, mistakes included. Everything else is real. The tools are the model's own
// catalogue (`model.get("commands")`: names, descriptions, JSON Schemas); each call goes through
// `model.dispatch` as untrusted JSON; a call that is malformed, unknown or not allowed comes
// back as an error with a code and a path, never a throw, and the script's next call is its
// correction. A middleware is the permission boundary: this app never lets the last visible
// city be hidden, whoever asks.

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

const data = demo.temperatures();
const chart = useChartRef();
const exchanges = shallowRef<readonly Exchange[]>([]);

// the app's rule, on every command whoever runs it: the returned function removes it
watchEffect((onCleanup) => {
    const remove = chart.value?.model.use(keepOneVisible);
    if (remove) onCleanup(remove);
});

const ask = (request: (typeof REQUESTS)[number]) => {
    const model = chart.value?.model;
    if (!model) return;
    const exchange = answer(model, data, request);
    exchanges.value = [
        { ...exchange, id: (exchanges.value[0]?.id ?? 0) + 1 },
        ...exchanges.value,
    ];
};
</script>

<template>
    <div :class="styles.layout">
        <Chart.Root
            :document="DOCUMENT"
            :data="data"
            :insets="INSETS"
            :chart-ref="chart"
            data-testid="chart"
            :class="styles.root"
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
        <div :class="styles.panel">
            <fieldset :class="styles.requests">
                <legend :class="styles.requestsTitle">
                    Ask the assistant{{
                        chart.value
                            ? ` (it has ${chart.value.model.get("commands").length} tools, from the model's catalogue)`
                            : ""
                    }}
                </legend>
                <Clickable.Button
                    v-for="request in REQUESTS"
                    :key="request.prompt"
                    variant="outline"
                    size="sm"
                    @click="ask(request)"
                >
                    {{ request.prompt }}
                </Clickable.Button>
            </fieldset>
            <Transcript :exchanges="exchanges" />
        </div>
    </div>
</template>
