<script setup lang="ts">
import { format } from "../_kit/format";
import { Chart, DOCUMENT, finance, NAMES } from "./chart";
import CostSwitch from "./cost-switch.vue";
import { styles } from "./styles";
import TypoList from "./typo-list.vue";

// Typed ids. `chart.ts` declares the series and axis ids once and binds them to the `Chart`
// parts with `typedChart` (a template cannot pass type arguments); from there a typo in a part's
// prop, a composable's argument or a command's payload does not compile under `vue-tsc`.
// `typos.ts` holds three of them, each under a `@ts-expect-error`, and the button runs them to
// show what the same mistake costs without the types: an answer at run time, in a chart that is
// already on screen. Change `"amount"` to `"amuont"` in this file to see the compiler say it
// first.

const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

const data = finance();
</script>

<template>
    <div :class="styles.layout">
        <Chart.Root
            :document="DOCUMENT"
            :data="data"
            zoom-axis-id="month"
            :insets="INSETS"
            data-testid="chart"
            :class="styles.root"
        >
            <div :class="styles.bar">
                <CostSwitch />
            </div>
            <div :class="styles.frame">
                <Chart.Plot
                    aria-label="Revenue and cost per month in 2025, thousands of dollars"
                    aria-roledescription="line chart"
                    :class="styles.plot"
                >
                    <Chart.Gridlines axis-id="amount" :line-class="styles.gridline" />
                    <Chart.Series>
                        <Chart.Line>
                            <template #render="{ props, state }">
                                <path v-bind="props" :class="[styles.series(state), styles.line]" />
                            </template>
                        </Chart.Line>
                    </Chart.Series>
                    <Chart.Axis axis-id="month">
                        <Chart.AxisTicks v-slot="{ tick, axis }">
                            <Chart.AxisTick :tick="tick">
                                <line :y2="5" :class="styles.tickMark" />
                                <text :y="20" text-anchor="middle" :class="styles.tickLabel">
                                    {{ format.tick(tick.value, axis.interval) }}
                                </text>
                            </Chart.AxisTick>
                        </Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Axis axis-id="amount">
                        <Chart.AxisTicks v-slot="{ tick }">
                            <Chart.AxisTick :tick="tick">
                                <text :x="-8" dy="0.32em" text-anchor="end" :class="styles.tickLabel">
                                    {{ format.number(tick.value) }}
                                </text>
                            </Chart.AxisTick>
                        </Chart.AxisTicks>
                    </Chart.Axis>
                    <Chart.Crosshair v-slot="crosshair">
                        <Chart.CrosshairLine :class="styles.crosshairLine" />
                        <Chart.CrosshairMarker :class="styles.crosshairMarker(crosshair)" />
                    </Chart.Crosshair>
                    <Chart.FocusIndicator :r="6" :class="styles.focusIndicator" />
                </Chart.Plot>
                <!-- `target.seriesId` is "revenue" | "cost": the record needs no fallback -->
                <Chart.Tooltip
                    data-testid="tooltip"
                    :offset="12"
                    :class="styles.tooltip"
                    v-slot="{ target }"
                >
                    <span :class="styles.tooltipSeries(target.seriesId)">{{ NAMES[target.seriesId] }}</span>
                    <span :class="styles.tooltipValue">{{ format.number(target.y) }} thousand</span>
                </Chart.Tooltip>
                <Chart.Legend role="group" aria-label="Series" :class="styles.legend" v-slot="{ series }">
                    <Chart.LegendItem :series-id="series.id" :class="styles.legendItem">
                        <span aria-hidden="true" :class="styles.swatch(series.id)" />
                        {{ NAMES[series.id] }}
                    </Chart.LegendItem>
                </Chart.Legend>
            </div>
            <TypoList />
        </Chart.Root>
    </div>
</template>
