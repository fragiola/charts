<script lang="ts">
    import { useChart } from "@fragiola/charts-svelte";
    import { Clickable } from "#/components/atoms/clickable";
    import { IDS } from "./plans";

    // Shows one series and hides the others, as one step: a batch applies all of it or nothing.

    let { seriesId }: { seriesId: string } = $props();
    const chart = useChart();

    function only() {
        chart.model.run("batch", {
            commands: IDS.map((id) => ({
                command: id === seriesId ? ("series.show" as const) : ("series.hide" as const),
                payload: { seriesId: id },
            })),
        });
    }
</script>

<Clickable.Button variant="ghost" size="sm" aria-label={`Show only ${seriesId}`} onclick={only}>
    Only
</Clickable.Button>
