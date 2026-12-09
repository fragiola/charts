<script setup lang="ts">
import { Chart, type ChartDocument } from "@fragiola/charts-vue";
// the WebGL painter is opt-in, like every painter
import { ChartWebgl } from "@fragiola/charts-vue/webgl";
import { announce } from "../_kit/announce";
import { CLUSTER_IDS, demo } from "../_kit/data";
import { format } from "../_kit/format";
import { styles } from "./styles";

// 300 000 points drawn with WebGL. The values are uploaded to the GPU once; a zoom or a pan step
// changes a few uniforms and uploads nothing, so a frame costs the CPU next to nothing on a
// hardware GPU. The painter is the app's choice, never the library's: on a machine with no GPU
// (a software rasterizer) the canvas painter is the faster one, and swapping them is one line.
// The look comes from the same CSS custom properties as the canvas (token mode), and the DOM over
// it is the same.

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

const INSETS = { top: 16, bottom: 32, start: 48, end: 16 };

const formatAnnouncement = announce.formatter({
    seriesName: nameOf,
    x: format.number,
    y: format.number,
});

const data = demo.clusters(POINTS);
</script>

<template>
    <figure :class="styles.figure">
        <figcaption :class="styles.caption">
            300,000 measurements in four regions, drawn with WebGL
        </figcaption>
        <Chart.Root
            :document="DOCUMENT"
            :data="data"
            :insets="INSETS"
            data-testid="chart"
            :class="styles.root"
        >
            <Chart.Layer>
                <Chart.Gridlines axis-id="y" :line-class="styles.gridline" />
                <Chart.Gridlines axis-id="x" :line-class="styles.gridline" />
            </Chart.Layer>
            <ChartWebgl :class="styles.canvas" />
            <Chart.Plot
                aria-label="300,000 measurements in the North, East, South and West regions"
                aria-roledescription="scatter plot"
                :class="styles.plot"
            >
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
            <Chart.Tooltip
                data-testid="tooltip"
                :offset="12"
                :class="styles.tooltip"
                v-slot="{ target }"
            >
                <span :class="styles.tooltipSeries(target.seriesId)">{{ nameOf(target.seriesId) }}</span>
                <span :class="styles.tooltipValue">
                    {{ format.number(target.x) }}, {{ format.number(target.y) }}
                </span>
            </Chart.Tooltip>
            <Chart.LiveRegion :class="styles.live" :format="formatAnnouncement" />
        </Chart.Root>
    </figure>
</template>
