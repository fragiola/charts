<script lang="ts">
    import { useChart } from "@fragiola/charts-svelte";
    import { Clickable } from "#/components/atoms/clickable";
    import { IDS } from "./plans";

    const chart = useChart();

    function showAll() {
        chart.model.run("batch", {
            commands: IDS.map((seriesId) => ({
                command: "series.show" as const,
                payload: { seriesId },
            })),
        });
    }
</script>

<Clickable.Button variant="outline" size="sm" onclick={showAll}>Show all</Clickable.Button>
