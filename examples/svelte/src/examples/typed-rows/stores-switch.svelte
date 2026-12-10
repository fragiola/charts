<script lang="ts">
    import { useChart, useChartLegendItem } from "@fragiola/charts-svelte";
    import { Clickable } from "#/components/atoms/clickable";
    import type { Types } from "./chart";

    // A rune with the registry: its argument is checked, and so is the command's payload.

    const chart = useChart<Types>();
    const stores = useChartLegendItem<Types>("stores");
</script>

<Clickable.Button
    variant="outline"
    size="sm"
    aria-pressed={!stores.state.hidden}
    onclick={() => chart.model.run("series.toggle", { seriesId: "stores" })}
>
    Show the stores
</Clickable.Button>
