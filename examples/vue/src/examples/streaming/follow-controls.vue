<script setup lang="ts">
import { useChart, useChartSelector } from "@fragiola/charts-vue";
import { Clickable } from "#/components/atoms/clickable";
import { styles } from "./styles";

// Whether the time axis shows the feed's newest point as it grows, and two ways to it. Follow is
// model state: `model.is("axis-following")` answers, `viewport.follow` asks for it, and a zoom
// that ends at the newest point follows from then on.

const MINUTE_MS = 60_000;
/** the span "Last 6 hours" zooms to: six hours of one reading a minute */
const TAIL_MS = 360 * MINUTE_MS;

const chart = useChart();
// read again on every commit of the model
const following = useChartSelector(() =>
    chart.model.is("axis-following", { axisId: "time" }),
);

const zoomToTail = () => {
    const feed = chart.data.get("feed");
    const newest = feed?.x[feed.length - 1];
    if (newest === undefined) return;
    chart.model.run("viewport.zoom", {
        axisId: "time",
        domain: [newest - TAIL_MS, newest],
    });
};
const goLive = () => chart.model.run("viewport.follow", { axisId: "time" });
</script>

<template>
    <Clickable.Button variant="outline" size="sm" @click="zoomToTail">
        Last 6 hours
    </Clickable.Button>
    <Clickable.Button variant="outline" size="sm" :disabled="following" @click="goLive">
        Go live
    </Clickable.Button>
    <span
        data-testid="follow"
        :data-following="following ? '' : undefined"
        :class="styles.follow"
    >
        {{ following ? "Live" : "Scrolled back" }}
    </span>
</template>
