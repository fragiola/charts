<!--
    The tables of tests/data-table.test.ts: a `Chart.DataTable` with the test's props (`table`), in
    a root with the test's props (`root`; `null`: the table alone, beside no chart), its cells the
    test's own (`cells`) or the default ones, its header the default one, a sortable one, a plain
    `th`, or none (`header`), its caption a prop or a snippet, its sort bound (`bound`) or not, and
    its states seen through a `render` snippet (`states`).
-->
<script lang="ts">
    import {
        Chart,
        type ChartContextValue,
        type ChartData,
        type ChartDataTableRow,
        type ChartDataTableState,
        type ChartDocument,
        type ChartTableSort,
        type RenderSnippetProps,
    } from "../../src/index.js";
    import Capture from "./capture.svelte";
    import { fakeHost } from "./chart.js";

    let {
        root = {},
        document,
        data,
        table = {},
        cells = true,
        header = "default",
        captionSnippet = false,
        bound = false,
        onbound,
        states,
        capture,
    }: {
        root?: Record<string, unknown> | null;
        document?: ChartDocument | undefined;
        data?: ChartData | undefined;
        table?: Record<string, unknown>;
        cells?: boolean;
        header?: "default" | "sortable" | "plain" | "none";
        captionSnippet?: boolean;
        bound?: boolean;
        onbound?: ((sort: ChartTableSort | undefined) => void) | undefined;
        states?: ChartTableSort[] | undefined;
        capture?: ((chart: ChartContextValue) => void) | undefined;
    } = $props();

    const host = fakeHost();
    // svelte-ignore state_referenced_locally
    let sort: ChartTableSort | undefined = $state(table.sort as ChartTableSort | undefined);
    $effect(() => {
        onbound?.($state.snapshot(sort) as ChartTableSort | undefined);
    });
    const tableProps = $derived({ rowHeight: 20, ...table } as { rowHeight: number });
    const children = $derived(cells ? ownCells : undefined);
    const headerCells = $derived(
        header === "sortable"
            ? sortable
            : header === "plain"
              ? plain
              : header === "none"
                ? null
                : undefined,
    );
    const render = $derived(states ? seen : undefined);
    const caption = $derived(captionSnippet ? ownCaption : undefined);
</script>

{#snippet ownCells(row: ChartDataTableRow)}
    <th scope="row">{row.key}</th>
    {#each row.cells as cell (cell.seriesId)}
        <td>{cell.index === undefined ? "none" : String(cell.value)}</td>
    {/each}
{/snippet}

{#snippet sortable()}
    <Chart.DataTableHeader>
        <Chart.DataTableSort>X</Chart.DataTableSort>
    </Chart.DataTableHeader>
    <Chart.DataTableHeader seriesId="a">
        <Chart.DataTableSort>A</Chart.DataTableSort>
    </Chart.DataTableHeader>
    <Chart.DataTableHeader seriesId="b">B, not sortable</Chart.DataTableHeader>
{/snippet}

{#snippet plain()}<th>x</th>{/snippet}

{#snippet ownCaption()}Every point{/snippet}

{#snippet seen({ props: own, state, children: content }: RenderSnippetProps<ChartDataTableState, HTMLDivElement>)}
    {(states?.push(state.sort), "")}
    <div {...own}>{@render content()}</div>
{/snippet}

{#snippet dataTable()}
    {#if bound}
        <Chart.DataTable
            {...tableProps}
            data={root ? undefined : data}
            {children}
            header={headerCells}
            {render}
            {...caption ? { caption } : {}}
            bind:sort
        />
    {:else}
        <Chart.DataTable
            {...tableProps}
            data={root ? undefined : data}
            {children}
            header={headerCells}
            {render}
            {...caption ? { caption } : {}}
        />
    {/if}
{/snippet}

{#if root}
    <Chart.Root {document} {data} {host} {...root}>
        {@render dataTable()}
        {#if capture}<Capture {capture} />{/if}
    </Chart.Root>
{:else}
    <div>{@render dataTable()}</div>
{/if}
