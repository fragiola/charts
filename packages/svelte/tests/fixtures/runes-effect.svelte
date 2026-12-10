<!--
    The app's effect that runs a command (tests/runes.test.ts): it reads the brush through a rune
    and makes what the brush holds the selection, written the plain way, with no `untrack`.
-->
<script lang="ts">
    import {
        type ChartState,
        pointsInBrush,
        useChart,
        useChartSelector,
    } from "../../src/index.js";

    let { runs }: { runs: { count: number } } = $props();

    const chart = useChart();
    const brush = useChartSelector((state: ChartState) => state.brush);

    $effect(() => {
        const next = brush.current;
        runs.count += 1;
        if (!next) return;
        chart.model.run("selection.set", {
            points: pointsInBrush(chart.model.get("chart-state"), chart.data, next),
        });
    });
</script>
