<script setup lang="ts">
import { Chart, type ChartDocument } from "@fragiola/charts-vue";
// the canvas painter is opt-in: an app that draws in SVG never downloads it
import { ChartCanvas } from "@fragiola/charts-vue/canvas";
import { announce } from "../_kit/announce";
import { CLUSTER_IDS, demo } from "../_kit/data";
import { format } from "../_kit/format";
import BrushSummary from "./brush-summary.vue";
import { styles } from "./styles";

// 300 000 points on a canvas. Where points are denser than the plot's pixels the painter counts
// them per pixel and blends each pixel once, so a frame costs the plot's size, not the data's;
// a zoom or pan step moves the picture and repaints when the gesture rests. One spatial index
// answers the hover in any of the 300 000. The brush is a rectangle here (`brush-axis-ids` names
// an x and a y axis): Shift + drag marks a region, and the app counts what it holds
// (`pointsInBrush`) and offers to zoom to it.

const POINTS = 300_000;

const NAMES: Record<string, string> = {
    north: "North",
    east: "East",
    south: "South",
    west: "West",
};
const nameOf = (seriesId: string) => NAMES[seriesId] ?? seriesId;

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "x", dimension: "x", scale: "linear", nice: true },
        { id: "y", dimension: "y", scale: "linear", nice: true },
    ],
    series: CLUSTER_IDS.map((id) => ({
        id,
        kind: "scatter" as const,
        xAxisId: "x",
        yAxisId: "y",
    })),
};

const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };
/** a stable array: the brush ranges over both axes, so it is a rectangle */
const BRUSH_AXES = ["x", "y"] as const;

const formatAnnouncement = announce.formatter({
    seriesName: nameOf,
    x: format.number,
    y: format.number,
});

const data = demo.clusters(POINTS);
</script>

<template>
    <Chart.Root
        :document="DOCUMENT"
        :data="data"
        :insets="INSETS"
        :brush-axis-ids="BRUSH_AXES"
        data-testid="chart"
        :class="styles.root"
    >
        <div :class="styles.frame">
            <Chart.Layer>
                <Chart.Gridlines axis-id="y" :line-class="styles.gridline" />
                <Chart.Gridlines axis-id="x" :line-class="styles.gridline" />
            </Chart.Layer>
            <ChartCanvas :class="styles.canvas" />
            <Chart.Plot
                aria-label="300,000 measurements in the North, East, South and West regions"
                aria-roledescription="scatter plot"
                :class="styles.plot"
            >
                <Chart.Brush :class="styles.brush" />
                <Chart.Axis axis-id="x">
                    <Chart.AxisTicks v-slot="{ tick }">
                        <Chart.AxisTick :tick="tick">
                            <line :y2="5" :class="styles.tickMark" />
                            <text :y="20" text-anchor="middle" :class="styles.tickLabel">
                                {{ format.number(tick.value) }}
                            </text>
                        </Chart.AxisTick>
                    </Chart.AxisTicks>
                </Chart.Axis>
                <Chart.Axis axis-id="y">
                    <Chart.AxisTicks v-slot="{ tick }">
                        <Chart.AxisTick :tick="tick">
                            <text :x="-8" dy="0.32em" text-anchor="end" :class="styles.tickLabel">
                                {{ format.number(tick.value) }}
                            </text>
                        </Chart.AxisTick>
                    </Chart.AxisTicks>
                </Chart.Axis>
                <Chart.Crosshair>
                    <Chart.CrosshairMarker :r="5" :class="styles.crosshairMarker" />
                </Chart.Crosshair>
                <Chart.FocusIndicator :r="7" :class="styles.focusIndicator" />
            </Chart.Plot>
            <Chart.Tooltip data-testid="tooltip" :offset="12" :class="styles.tooltip" v-slot="{ target }">
                <span :class="styles.tooltipSeries(target.seriesId)">{{ nameOf(target.seriesId) }}</span>
                <span :class="styles.tooltipValue">
                    {{ format.number(target.x) }}, {{ format.number(target.y) }}
                </span>
            </Chart.Tooltip>
            <Chart.Legend role="group" aria-label="Regions" :class="styles.legend" v-slot="{ series }">
                <Chart.LegendItem :series-id="series.id" :class="styles.legendItem">
                    <span aria-hidden="true" :class="styles.swatch(series.id)" />
                    {{ nameOf(series.id) }}
                </Chart.LegendItem>
            </Chart.Legend>
            <Chart.LiveRegion :class="styles.live" :format="formatAnnouncement" />
        </div>
        <!-- inside the root, where `useChart` finds the model and the data -->
        <BrushSummary :name-of="nameOf" />
    </Chart.Root>
</template>
