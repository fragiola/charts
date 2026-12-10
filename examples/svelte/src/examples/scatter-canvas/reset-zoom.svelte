<script lang="ts">
    import { type ChartState, useChart, useChartSelector } from "@fragiola/charts-svelte";
    import { Clickable } from "#/components/atoms/clickable";

    // Your own control over the chart's model: it reads the viewport (zoomed when an axis has a
    // range of its own) and runs a command. Rendered inside `Chart.Root`, where `useChart` finds
    // the model.

    const chart = useChart();
    const zoomed = useChartSelector((state: ChartState) => Object.keys(state.viewport).length > 0);
</script>

<Clickable.Button
    variant="outline"
    size="sm"
    disabled={!zoomed.current}
    onclick={() => chart.model.run("viewport.reset", {})}
>
    Reset zoom
</Clickable.Button>
