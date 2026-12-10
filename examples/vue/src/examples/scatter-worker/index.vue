<script setup lang="ts">
import { Chart, type ChartDocument } from "@fragiola/charts-vue";
// the worker painter is opt-in, like every painter
import { ChartWorkerCanvas } from "@fragiola/charts-vue/worker";
import { announce } from "../_kit/announce";
import { CLUSTER_IDS, demo } from "../_kit/data";
import { format } from "../_kit/format";
import { styles } from "./styles";

// A million points painted in a worker. The canvas is handed to the worker once
// (`transferControlToOffscreen`), the values go with it, and from then on the main thread sends
// one small message per frame: it keeps the engine, the DOM over the canvas and the keyboard,
// and a long paint never blocks a click. Where a browser has no `OffscreenCanvas` the same
// component paints on the main thread, and the chart is the same.

const POINTS = 1_000_000;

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

/**
 * Starts the worker of `paint-worker.ts`. The library never starts one: how a worker script is
 * bundled is the app's build tool's, and this `new URL(…, import.meta.url)` form is the one
 * bundlers follow. A stable function: the component calls it once, when the canvas mounts.
 */
const startWorker = () =>
    new Worker(new URL("./paint-worker.ts", import.meta.url), {
        type: "module",
    });

const data = demo.clusters(POINTS);
</script>

<template>
    <figure :class="styles.figure">
        <figcaption :class="styles.caption">
            1,000,000 measurements in four regions, painted in a worker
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
            <ChartWorkerCanvas :worker="startWorker" :class="styles.canvas" />
            <Chart.Plot
                aria-label="A million measurements in the North, East, South and West regions"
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
