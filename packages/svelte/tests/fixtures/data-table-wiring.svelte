<!-- A header or a sort button outside where it belongs: a wiring mistake (tests/data-table.test.ts). -->
<script lang="ts">
    import { Chart, type ChartData } from "../../src/index.js";

    let { which, data }: { which: "header" | "sort"; data: ChartData } = $props();
</script>

{#snippet header()}<Chart.DataTableSort />{/snippet}

{#if which === "header"}
    <table><thead><tr><Chart.DataTableHeader /></tr></thead></table>
{:else}
    <Chart.DataTable rowHeight={20} {data} seriesIds={["a"]} {header} />
{/if}
