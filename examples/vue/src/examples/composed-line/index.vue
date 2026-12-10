<script setup lang="ts">
import { Chart, type ChartDocument } from "@fragiola/charts-vue";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import { styles } from "./styles";

// Fully composed: nothing here is a default. The document says what there is (two line series on
// a UTC time axis and a linear one), the data store holds their values, and every part is
// replaced by the app's own: the line, each tick's mark and label, the crosshair's line and
// marker, the tooltip's content and the legend's items. The few-lines examples (`basic-line`,
// `time-lines`) are these same parts with no slot. Wheel zooms, drag pans, a double click
// resets; the legend hides a series.

const NAMES: Record<string, string> = { solar: "Solar", wind: "Wind" };

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "day", dimension: "x", scale: "time", timeZone: "UTC" },
        { id: "output", dimension: "y", scale: "linear", nice: true },
    ],
    series: [
        { id: "solar", kind: "line", xAxisId: "day", yAxisId: "output" },
        { id: "wind", kind: "line", xAxisId: "day", yAxisId: "output" },
    ],
};

/** The room the axes' labels take around the plot, in pixels. */
const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

const data = demo.energy();
</script>

<template>
    <figure :class="styles.figure">
        <figcaption :class="styles.caption">Daily output in 2025, MWh</figcaption>
        <Chart.Root
            :document="DOCUMENT"
            :data="data"
            :insets="INSETS"
            data-testid="chart"
            :class="styles.root"
        >
            <Chart.Plot
                aria-label="Daily output of the solar and wind farms in 2025"
                aria-roledescription="line chart"
                :class="styles.plot"
            >
                <Chart.Gridlines axis-id="output" :line-class="styles.gridline" />
                <Chart.Series>
                    <Chart.Line>
                        <!-- the series' colour, from the part's state -->
                        <template #render="{ props, state }">
                            <path v-bind="props" :class="[styles.series(state), styles.line]" />
                        </template>
                    </Chart.Line>
                </Chart.Series>
                <Chart.Axis axis-id="day">
                    <Chart.AxisLine :class="styles.axisLine" />
                    <Chart.AxisTicks v-slot="{ tick, axis }">
                        <Chart.AxisTick :tick="tick">
                            <line :y2="5" :class="styles.tickMark" />
                            <text :y="20" text-anchor="middle" :class="styles.tickLabel">
                                {{ format.tick(tick.value, axis.interval) }}
                            </text>
                        </Chart.AxisTick>
                    </Chart.AxisTicks>
                </Chart.Axis>
                <Chart.Axis axis-id="output">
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
            <Chart.Tooltip
                data-testid="tooltip"
                :offset="12"
                :class="styles.tooltip"
                v-slot="{ target }"
            >
                <span :class="styles.tooltipSeries(target.seriesId)">{{ NAMES[target.seriesId] }}</span>
                <span :class="styles.tooltipDay">{{ format.day(target.x) }}</span>
                <span :class="styles.tooltipValue">{{ format.number(target.y) }} MWh</span>
            </Chart.Tooltip>
            <Chart.Legend role="group" aria-label="Series" :class="styles.legend" v-slot="{ series }">
                <Chart.LegendItem :series-id="series.id" :class="styles.legendItem">
                    <span aria-hidden="true" :class="styles.swatch(series.id)" />
                    {{ NAMES[series.id] }}
                </Chart.LegendItem>
            </Chart.Legend>
        </Chart.Root>
    </figure>
</template>
