<script module lang="ts">
    import type { ChartTypes, SortDirection } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { HtmlPartProps } from "../utils/render.js";

    /** A column header's state. */
    export interface ChartDataTableHeaderState<T extends ChartTypes = ChartTypes> {
        /** the series it heads; undefined: the x column */
        readonly seriesId: T["seriesId"] | undefined;
        /** the series' field its column holds (`"base"`, `data-field`); undefined: its values */
        readonly field: string | undefined;
        /** the series' place among the chart's series, from 1 (`data-series-index`) */
        readonly seriesIndex: number | undefined;
        /**
         * the axis the column's values are on, when the table is in a chart: the x column's is
         * the axis the series are joined on (`data-axis-id`)
         */
        readonly axisId: T["axisId"] | undefined;
        /** how the table is sorted by this column; undefined: it is sorted by another */
        readonly sorted: SortDirection | undefined;
    }

    export type ChartDataTableHeaderProps<T extends ChartTypes = ChartTypes> =
        HtmlPartProps<
            ChartDataTableHeaderState<T>,
            HTMLTableCellElement,
            "scope" | "aria-sort"
        > & {
            /** the series this column holds; leave it out for the x column */
            seriesId?: T["seriesId"] | undefined;
            /** the series' field this column holds (`"base"`); leave it out for its values */
            field?: string | undefined;
            /** the app's column name, and a `Chart.DataTableSort` around it to sort by it */
            children?: Snippet | undefined;
        };
</script>

<!--
    @component
    `Chart.DataTableHeader`: a column header of `Chart.DataTable` (a `th` with `scope="col"`), in
    its `header` snippet. It carries `aria-sort` and `data-sorted` while the table is sorted by its
    column, `data-series-id` / `data-series-index` for a series' column, `data-field` for the
    column of one of its fields (`"base"`), and `data-axis-id`.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { chartDataTable } from "@fragiola/charts";
    import {
        findDataTableContext,
        setDataTableHeaderContext,
    } from "../utils/data-table-context.js";
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";

    let {
        seriesId,
        field,
        children,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartDataTableHeaderProps<T> = $props();

    const table = findDataTableContext();
    if (!table) {
        throw new Error(
            "Chart.DataTableHeader must be inside the `header` of <Chart.DataTable>",
        );
    }
    setDataTableHeaderContext({
        get seriesId() {
            return seriesId;
        },
        get field() {
            return field;
        },
    });
    const refs = refProps<HTMLTableCellElement>((element) => {
        ref = element;
    });
    const partState = $derived.by((): ChartDataTableHeaderState<T> => {
        const header = chartDataTable.header(
            table.columns,
            table.sort,
            seriesId,
            field,
        );
        return {
            seriesId,
            field,
            seriesIndex: header.seriesIndex,
            axisId: header.axisId as T["axisId"] | undefined,
            sorted: header.sorted,
        };
    });
    const attrs: RenderedProps<HTMLTableCellElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                ...dataAttributes({
                    "charts-part": "data-table-header",
                    "series-id": partState.seriesId,
                    field: partState.field,
                    "series-index": partState.seriesIndex,
                    "axis-id": partState.axisId,
                    sorted: partState.sorted,
                }),
                scope: "col",
                ...(partState.sorted ? { "aria-sort": partState.sorted } : {}),
                ...refs,
            },
        }),
    );
</script>

{#snippet content()}{@render children?.()}{/snippet}

{#if render}
    {@render render({ props: attrs, state: partState, children: content })}
{:else}
    <th {...attrs}>{@render children?.()}</th>
{/if}
