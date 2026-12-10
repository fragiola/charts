<script lang="ts">
    import { type ChartState, useChart, useChartSelector } from "@fragiola/charts-svelte";
    import { Clickable } from "#/components/atoms/clickable";
    import { format } from "../_kit/format";
    import { styles } from "./styles";

    // Your own controls over the chart's model: they read the viewport and the brush, and run
    // commands. A button is enabled by what its command would do, so it cannot drift from it.

    // stable selectors: each rune changes only when its slice of the state changes
    const shownDays = (state: ChartState) => state.viewport.day;
    const brushedDays = (state: ChartState) =>
        state.brush?.ranges.find((range) => range.axisId === "day")?.range;

    const period = (range: readonly [number, number]) =>
        `${format.day(range[0])} to ${format.day(range[1])}`;

    const chart = useChart();
    const shown = useChartSelector(shownDays);
    const brushed = useChartSelector(brushedDays);

    // one step: every brushed axis is fitted, then the brush goes
    const zoomToBrush = () =>
        chart.model.run("batch", {
            commands: [
                { command: "viewport.fit", payload: { to: "brush" } },
                { command: "brush.clear" },
            ],
        });
    const resetZoom = () => chart.model.run("viewport.reset", {});
</script>

<Clickable.Button variant="outline" size="sm" disabled={!brushed.current} onclick={zoomToBrush}>
    Zoom to brush
</Clickable.Button>
<Clickable.Button variant="outline" size="sm" disabled={!shown.current} onclick={resetZoom}>
    Reset zoom
</Clickable.Button>
<output data-testid="period" class={styles.period}>
    {brushed.current
        ? `Brushed: ${period(brushed.current)}`
        : shown.current
          ? `Showing ${period(shown.current)}`
          : "Showing all of 2025"}
</output>
