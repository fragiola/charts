<script module lang="ts">
    import type { ChartTypes, SortDirection } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { HtmlPartProps } from "../utils/render.js";

    /** A sort button's state. */
    export interface ChartDataTableSortState<T extends ChartTypes = ChartTypes> {
        /** the series whose column it sorts; undefined: the x column */
        readonly seriesId: T["seriesId"] | undefined;
        /** the series' field its column holds (`"base"`, `data-field`); undefined: its values */
        readonly field: string | undefined;
        /** how the table is sorted by its column; undefined: it is sorted by another */
        readonly sorted: SortDirection | undefined;
    }

    export type ChartDataTableSortProps<T extends ChartTypes = ChartTypes> =
        HtmlPartProps<ChartDataTableSortState<T>, HTMLButtonElement, "type"> & {
            /** the app's column name (the button's accessible name) */
            children?: Snippet | undefined;
        };
</script>

<!--
    @component
    `Chart.DataTableSort`: the `button` in a `Chart.DataTableHeader` that sorts the table by that
    column: ascending, then descending on the next press. The header says the order
    (`aria-sort`); the button carries `data-sorted` for the app's arrow.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { chartDataTable } from "@fragiola/charts";
    import {
        findDataTableContext,
        findDataTableHeaderContext,
    } from "../utils/data-table-context.js";
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";

    let {
        children,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartDataTableSortProps<T> = $props();

    const table = findDataTableContext();
    const header = findDataTableHeaderContext();
    if (!table || !header) {
        throw new Error(
            "Chart.DataTableSort must be inside <Chart.DataTableHeader>",
        );
    }
    const onclick = () => {
        table.setSort(
            chartDataTable.nextSort(table.sort, header.seriesId, header.field),
        );
    };
    const refs = refProps<HTMLButtonElement>((element) => {
        ref = element;
    });
    const partState = $derived.by((): ChartDataTableSortState<T> => {
        const { seriesId, field } = header;
        const { sort } = table;
        return {
            seriesId: seriesId as T["seriesId"] | undefined,
            field,
            sorted:
                sort.seriesId === seriesId && sort.field === field
                    ? sort.direction
                    : undefined,
        };
    });
    const attrs: RenderedProps<HTMLButtonElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                ...dataAttributes({
                    "charts-part": "data-table-sort",
                    "series-id": partState.seriesId,
                    field: partState.field,
                    sorted: partState.sorted,
                }),
                type: "button",
                onclick,
                ...refs,
            },
        }),
    );
</script>

{#snippet content()}{@render children?.()}{/snippet}

{#if render}
    {@render render({ props: attrs, state: partState, children: content })}
{:else}
    <button {...attrs}>{@render children?.()}</button>
{/if}
