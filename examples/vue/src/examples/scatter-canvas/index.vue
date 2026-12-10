<script setup lang="ts">
import { Chart, type ChartDocument } from "@fragiola/charts-vue";
// the canvas painter is opt-in: an app that draws in SVG never downloads it
import { ChartCanvas } from "@fragiola/charts-vue/canvas";
import { announce } from "../_kit/announce";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import ResetZoom from "./reset-zoom.vue";
import { styles } from "./styles";

// A hybrid chart: 20 000 points painted on a canvas, under an SVG layer for what a person reads
// and touches (the axes, the brush, the hovered, selected and focused points) and HTML for the
// tooltip and the legend. The layers stack in document order. Wheel zooms, drag pans, Shift+drag
// brushes, a click selects; the keyboard walks the points as on any chart.

const POINTS = 20_000;

const NAMES: Record<string, string> = {
    north: "North",
    east: "East",
    south: "South",
    west: "West",
};

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "x", dimension: "x", scale: "linear", nice: true },
        { id: "y", dimension: "y", scale: "linear", nice: true },
    ],
    series: Object.keys(NAMES).map((id) => ({
        id,
        kind: "scatter" as const,
        xAxisId: "x",
        yAxisId: "y",
    })),
};

const INSETS = { top: 40, bottom: 32, start: 48, end: 16 };

const formatAnnouncement = announce.formatter({
    seriesName: (seriesId) => NAMES[seriesId] ?? seriesId,
    x: format.number,
    y: format.number,
});

const data = demo.clusters(POINTS);
</script>

<template>
    <figure :class="styles.figure">
        <figcaption :class="styles.caption">
            20,000 measurements in four regions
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
            <ChartCanvas :class="styles.canvas" />
            <Chart.Plot
                aria-label="Measurements in the North, East, South and West regions"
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
                <Chart.SelectedPoints v-slot="{ point }">
                    <Chart.Point :point="point" :r="5" :class="styles.selectedPoint(point.seriesId)" />
                </Chart.SelectedPoints>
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
                <span :class="styles.tooltipSeries(target.seriesId)">{{ NAMES[target.seriesId] }}</span>
                <span :class="styles.tooltipValue">
                    {{ format.number(target.x) }}, {{ format.number(target.y) }}
                </span>
            </Chart.Tooltip>
            <Chart.Legend role="group" aria-label="Regions" :class="styles.legend" v-slot="{ series }">
                <Chart.LegendItem :series-id="series.id" :class="styles.legendItem">
                    <span aria-hidden="true" :class="styles.swatch(series.id)" />
                    {{ NAMES[series.id] }}
                </Chart.LegendItem>
            </Chart.Legend>
            <Chart.LiveRegion :class="styles.live" :format="formatAnnouncement" />
            <!-- inside the root, where `useChart` finds the model -->
            <div :class="styles.actions">
                <ResetZoom />
            </div>
        </Chart.Root>
    </figure>
</template>
