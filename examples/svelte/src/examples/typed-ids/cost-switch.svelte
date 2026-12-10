<script lang="ts">
    import { useChart, useChartLegendItem } from "@fragiola/charts-svelte";
    import { Clickable } from "#/components/atoms/clickable";
    import type { Types } from "./chart";

    // A rune with the registry: its argument is checked, and so is the command's payload.

    const chart = useChart<Types>();
    const cost = useChartLegendItem<Types>("cost");
</script>

<Clickable.Button
    variant="outline"
    size="sm"
    aria-pressed={!cost.state.hidden}
    onclick={() => chart.model.run("series.toggle", { seriesId: "cost" })}
>
    Compare with cost
</Clickable.Button>
