<script lang="ts">
    import { pointsInBrush, useChart } from "@fragiola/charts-svelte";
    import { Clickable } from "#/components/atoms/clickable";
    import { format } from "../_kit/format";
    import { styles } from "./styles";

    // What the brushed rectangle holds, counted when a brush gesture ends (its last commit is the
    // one that is not transient), and two things to do with it. The brush only marks a region:
    // the counting, the zoom and the words are the app's.

    interface Count {
        readonly seriesId: string;
        readonly points: number;
    }

    let { nameOf }: { nameOf: (seriesId: string) => string } = $props();

    const chart = useChart();
    let counts = $state.raw<readonly Count[] | null>(null);

    // the chart's model and data, followed if the root makes others
    $effect(() => {
        const { model, data } = chart;
        return model.subscribe((event) => {
            if (event.transient) return;
            if (event.before.brush === event.after.brush) return;
            if (!event.after.brush) {
                counts = null;
                return;
            }
            const bySeries = new Map<string, number>();
            for (const point of pointsInBrush(event.after, data)) {
                bySeries.set(point.seriesId, (bySeries.get(point.seriesId) ?? 0) + 1);
            }
            counts = [...bySeries].map(([seriesId, points]) => ({ seriesId, points }));
        });
    });

    const summary = $derived.by(() => {
        if (counts === null) return "Shift + drag to brush a region";
        const total = counts.reduce((sum, count) => sum + count.points, 0);
        const list = counts
            .map((count) => `${nameOf(count.seriesId)} ${format.number(count.points)}`)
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

<div class={styles.bar}>
    <output data-testid="brushed" class={styles.brushed}>{summary}</output>
    <Clickable.Button variant="outline" size="sm" disabled={counts === null} onclick={zoomToRegion}>
        Zoom to region
    </Clickable.Button>
    <Clickable.Button variant="outline" size="sm" onclick={reset}>Reset</Clickable.Button>
</div>
