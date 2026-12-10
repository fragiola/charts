<script lang="ts">
    import { useChartSummary } from "@fragiola/charts-svelte";
    import { format } from "../_kit/format";
    import { styles } from "./styles";

    // The summary's facts, written from the chart's own data: `useChartSummary()` gives counts,
    // kinds and extents, never a sentence. It follows the chart (hide a city in the legend and it
    // says one line), and the plot's `aria-describedby` points at it beside the paragraph above.

    let { id }: { id: string } = $props();

    const summary = useChartSummary();
    const extentOf = (axisId: string) =>
        summary.current.axes.find((axis) => axis.axisId === axisId)?.extent;
    const text = $derived.by(() => {
        const days = extentOf("day");
        const degrees = extentOf("temperature");
        const { shown, points } = summary.current;
        return [
            `${shown} ${shown === 1 ? "line" : "lines"}, ${format.number(points)} points`,
            days ? `, from ${format.day(days[0])} to ${format.day(days[1])}` : "",
            degrees
                ? `, between ${format.number(degrees[0])} and ${format.number(degrees[1])} degrees`
                : "",
            ".",
        ].join("");
    });
</script>

<p {id} class={styles.summary}>{text}</p>
