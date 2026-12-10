<script setup lang="ts">
import { pointsInBrush, useChart } from "@fragiola/charts-vue";
import { computed, shallowRef, watchEffect } from "vue";
import { Clickable } from "#/components/atoms/clickable";
import { format } from "../_kit/format";
import { styles } from "./styles";

// What the brushed rectangle holds, counted when a brush gesture ends (its last commit is the
// one that is not transient), and two things to do with it. The brush only marks a region: the
// counting, the zoom and the words are the app's.

interface Count {
    readonly seriesId: string;
    readonly points: number;
}

const props = defineProps<{ nameOf: (seriesId: string) => string }>();

const chart = useChart();
const counts = shallowRef<readonly Count[] | null>(null);

// the chart's model and data, followed if the root makes others
watchEffect((onCleanup) => {
    const { model, data } = chart;
    onCleanup(
        model.subscribe((event) => {
            if (event.transient) return;
            if (event.before.brush === event.after.brush) return;
            if (!event.after.brush) {
                counts.value = null;
                return;
            }
            const bySeries = new Map<string, number>();
            for (const point of pointsInBrush(event.after, data)) {
                bySeries.set(
                    point.seriesId,
                    (bySeries.get(point.seriesId) ?? 0) + 1,
                );
            }
            counts.value = [...bySeries].map(([seriesId, points]) => ({
                seriesId,
                points,
            }));
        }),
    );
});

const summary = computed(() => {
    const current = counts.value;
    if (current === null) return "Shift + drag to brush a region";
    const total = current.reduce((sum, count) => sum + count.points, 0);
    const list = current
        .map(
            (count) =>
                `${props.nameOf(count.seriesId)} ${format.number(count.points)}`,
        )
        .join(", ");
    return `${format.number(total)} points in the region${list ? `: ${list}` : ""}`;
});

const zoomToRegion = () =>
    chart.model.run("batch", {
        commands: [
            { command: "viewport.fit", payload: { to: "brush" } },
            { command: "brush.clear" },
        ],
    });
const reset = () =>
    chart.model.run("batch", {
        commands: [{ command: "brush.clear" }, { command: "viewport.reset" }],
    });
</script>

<template>
    <div :class="styles.bar">
        <output data-testid="brushed" :class="styles.brushed">{{ summary }}</output>
        <Clickable.Button variant="outline" size="sm" :disabled="counts === null" @click="zoomToRegion">
            Zoom to region
        </Clickable.Button>
        <Clickable.Button variant="outline" size="sm" @click="reset">Reset</Clickable.Button>
    </div>
</template>
