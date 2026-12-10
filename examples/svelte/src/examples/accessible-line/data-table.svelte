<script lang="ts">
    import { Chart } from "@fragiola/charts-svelte";
    import { Clickable } from "#/components/atoms/clickable";
    import { format } from "../_kit/format";
    import SortArrow from "./sort-arrow.svelte";
    import { styles } from "./styles";

    // The same data as a table, for whoever reads a table better than a line. `Chart.DataTable`
    // joins the series on their day (a row per day, a column per city), sorts by any column,
    // renders only the rows in view and says the real size with `aria-rowcount`. The toggle, the
    // caption, the column names and every cell's text are the app's.

    let {
        seriesIds,
        seriesName,
    }: {
        seriesIds: readonly string[];
        seriesName: (seriesId: string) => string;
    } = $props();

    let open = $state(false);
</script>

<div class={styles.tableBar}>
    <Clickable.Button variant="outline" size="sm" aria-expanded={open} onclick={() => (open = !open)}>
        {open ? "Hide data table" : "Show data table"}
    </Clickable.Button>
</div>
{#if open}
    <Chart.DataTable
        {seriesIds}
        rowHeight={28}
        caption="Daily mean temperature in Lisbon and Porto, every day of 2025"
        data-testid="data-table"
        class={styles.table}
    >
        {#snippet header()}
            <Chart.DataTableHeader>
                <Chart.DataTableSort class={styles.sort}>
                    Day
                    <SortArrow />
                </Chart.DataTableSort>
            </Chart.DataTableHeader>
            {#each seriesIds as id (id)}
                <Chart.DataTableHeader seriesId={id} class={styles.numericHeader}>
                    <Chart.DataTableSort class={styles.sort}>
                        {seriesName(id)}
                        <SortArrow />
                    </Chart.DataTableSort>
                </Chart.DataTableHeader>
            {/each}
        {/snippet}
        <!-- a row is one day: its header, then each city's value on that day -->
        {#snippet children(row)}
            <th scope="row" class={styles.rowHeader}>{format.day(row.key)}</th>
            {#each row.cells as cell (cell.seriesId)}
                <td class={styles.numericCell}>
                    {cell.index === undefined ? "" : `${format.number(cell.value)} °C`}
                </td>
            {/each}
        {/snippet}
    </Chart.DataTable>
{/if}
