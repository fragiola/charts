<script setup lang="ts">
import { Chart, type ChartDocument } from "@fragiola/charts-vue";
import { ref, watch } from "vue";
import { Clickable } from "#/components/atoms/clickable";
import { announce } from "../_kit/announce";
import { demo } from "../_kit/data";
import { format } from "../_kit/format";
import FollowControls from "./follow-controls.vue";
import { styles } from "./styles";

// A live feed on the append path. The store keeps its last 50 000 points (`maxLength`) and the
// app only appends: 20 more every 200 ms, the oldest 20 dropped with them. The chart follows
// by itself: an axis that is not zoomed shows the whole window, a zoomed axis whose view ends at
// the newest point keeps its span and moves with the feed, and one that was scrolled back stays
// where it is until "Go live". The hover, the selection and the keyboard's focus move with
// their points, and a screen reader hears the new data as a sentence of the app's, at most once
// every few seconds.

const WINDOW = 50_000;
const PER_TICK = 20;
const TICK_MS = 200;

const DOCUMENT: ChartDocument = {
    version: 1,
    axes: [
        { id: "time", dimension: "x", scale: "time", timeZone: "UTC" },
        { id: "value", dimension: "y", scale: "linear", nice: true },
    ],
    series: [{ id: "feed", kind: "line", xAxisId: "time", yAxisId: "value" }],
};

const INSETS = { top: 16, bottom: 32, start: 48, end: 16 };

/** The app's sentences: a stream's new points are said like any other change. */
const formatAnnouncement = announce.formatter({
    seriesName: () => "Sensor",
    x: format.instant,
    y: format.number,
});

const feed = demo.feed("feed", WINDOW);
const running = ref(true);
const status = ref<HTMLOutputElement | null>(null);

watch(
    running,
    (on, _, onCleanup) => {
        if (!on) return;
        let appended = Number(status.value?.dataset.appended ?? 0);
        const timer = setInterval(() => {
            // all the app does: the store grows, drops its oldest points and tells the chart
            const result = feed.data.append("feed", feed.next(PER_TICK));
            if (!result.ok) return;
            appended += PER_TICK;
            // written straight to the DOM: a counter is no reason to render the example
            if (status.value) {
                status.value.dataset.appended = String(appended);
                status.value.textContent = `${format.number(appended)} points appended`;
            }
        }, TICK_MS);
        onCleanup(() => clearInterval(timer));
    },
    { immediate: true },
);
</script>

<template>
    <Chart.Root
        :document="DOCUMENT"
        :data="feed.data"
        :insets="INSETS"
        data-testid="chart"
        :class="styles.root"
    >
        <div :class="styles.bar">
            <Clickable.Button
                variant="outline"
                size="sm"
                :aria-pressed="!running"
                @click="running = !running"
            >
                {{ running ? "Pause" : "Resume" }}
            </Clickable.Button>
            <!-- inside the root, where `useChart` finds the model -->
            <FollowControls />
            <output
                ref="status"
                data-testid="feed-status"
                data-appended="0"
                :class="styles.status"
                v-once
            >
                0 points appended
            </output>
        </div>
        <div :class="styles.frame">
            <Chart.Plot
                aria-label="A sensor's readings, one a minute, live"
                aria-roledescription="line chart"
                :class="styles.plot"
            >
                <Chart.Gridlines axis-id="value" :line-class="styles.gridline" />
                <Chart.Series :item-class="styles.series">
                    <Chart.Line :class="styles.line" />
                </Chart.Series>
                <Chart.Axis axis-id="time">
                    <Chart.AxisTicks v-slot="{ tick, axis }">
                        <Chart.AxisTick :tick="tick">
                            <line :y2="5" :class="styles.tickMark" />
                            <text :y="20" text-anchor="middle" :class="styles.tickLabel">
                                {{ format.tick(tick.value, axis.interval) }}
                            </text>
                        </Chart.AxisTick>
                    </Chart.AxisTicks>
                </Chart.Axis>
                <Chart.Axis axis-id="value">
                    <Chart.AxisTicks v-slot="{ tick }">
                        <Chart.AxisTick :tick="tick">
                            <text :x="-8" dy="0.32em" text-anchor="end" :class="styles.tickLabel">
                                {{ format.number(tick.value) }}
                            </text>
                        </Chart.AxisTick>
                    </Chart.AxisTicks>
                </Chart.Axis>
                <Chart.SelectedPoints v-slot="{ point }">
                    <Chart.Point :point="point" :class="styles.selectedPoint" />
                </Chart.SelectedPoints>
                <Chart.Crosshair>
                    <Chart.CrosshairLine :class="styles.crosshairLine" />
                    <Chart.CrosshairMarker :class="styles.crosshairMarker" />
                </Chart.Crosshair>
                <Chart.FocusIndicator :r="6" :class="styles.focusIndicator" />
            </Chart.Plot>
            <Chart.Tooltip data-testid="tooltip" :offset="12" :class="styles.tooltip" v-slot="{ target }">
                <span :class="styles.tooltipTime">{{ format.instant(target.x) }}</span>
                <span :class="styles.tooltipValue">{{ format.number(target.y) }}</span>
            </Chart.Tooltip>
            <Chart.LiveRegion
                data-testid="live-region"
                :class="styles.live"
                :format="formatAnnouncement"
            />
        </div>
    </Chart.Root>
</template>
