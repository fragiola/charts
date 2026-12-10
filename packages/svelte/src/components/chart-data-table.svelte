<script module lang="ts">
    import type {
        ChartData,
        ChartDataTableRow,
        ChartTableSort,
        ChartTypes,
    } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { HtmlPartProps } from "../utils/render.js";

    /** The data table's state: its columns, the rows there are and the ones rendered now. */
    export interface ChartDataTableState<T extends ChartTypes = ChartTypes> {
        /** the series that are its columns, in order (once each, whatever fields follow it) */
        readonly seriesIds: readonly T["seriesId"][];
        readonly rowCount: number;
        /** the first and one-past-last rendered rows */
        readonly start: number;
        readonly end: number;
        /** the sort the rows follow (a `sort` by a series that is no column: by x, its direction) */
        readonly sort: ChartTableSort<T>;
    }

    export type ChartDataTableProps<T extends ChartTypes = ChartTypes> =
        HtmlPartProps<ChartDataTableState<T>, HTMLDivElement> & {
            /**
             * the series that are the table's columns, joined on x (default: every series of the
             * chart's document, in order; required beside a chart, with `data`); compared by
             * content
             */
            seriesIds?: readonly T["seriesId"][] | undefined;
            /** the data store, for a table outside `Chart.Root` (inside, the chart's) */
            data?: ChartData<T> | undefined;
            /** every row's height in pixels: the rows are virtualised, so it is fixed */
            rowHeight: number;
            /** rows rendered past each edge of the scrolled view (8) */
            overscan?: number | undefined;
            /**
             * how the rows are sorted, when the app holds it (`bind:sort`, or `sort` with
             * `onsortchange`). A sort by a series that is not one of the table's columns is
             * ignored: the rows are sorted by x in its direction, and the x header says so
             */
            sort?: ChartTableSort<T> | undefined;
            /**
             * how the rows are sorted at first (default: by x, ascending; descending when the axis
             * the first series is laid along is `reversed`, so the rows read as the chart does);
             * read when the table mounts
             */
            defaultSort?: ChartTableSort<T> | undefined;
            /** a `Chart.DataTableSort` was pressed: the sort it asks for */
            onsortchange?: ((sort: ChartTableSort<T>) => void) | undefined;
            /**
             * the table's caption, the app's words (a string or a snippet): rendered in a
             * `caption`, which names the table and the scrolling region around it
             */
            caption?: string | Snippet | undefined;
            /**
             * the header row's cells: a `Chart.DataTableHeader` per column (or the app's own
             * `th`); `null` for no header row. Default inside `Chart.Root`: a sortable header per
             * column, labelled with the app's own strings as the default legend is: each series'
             * id, a field's column its field's name as the store holds it (`base`), and for the x
             * column the x field of a chart made from rows, else the x axis' id
             * when the app gave one (an axis with no `id` in the document has a made-up one: its
             * header is a nameless `td`, with no sort button; give `header` to name it)
             */
            header?: Snippet | null | undefined;
            /**
             * a row's cells (`{#snippet children(row)}`): the app's formatted values. Without it: a
             * row header with the x value and a cell per series, written by the root's `format`
             * (empty without one)
             */
            children?: Snippet<[ChartDataTableRow<T>]> | undefined;
        };

    /** The scroll position, the view's height and where the rows start in the scrolled content. */
    interface ScrollPlace {
        readonly top: number;
        readonly height: number;
        readonly offset: number;
    }

    const DEFAULT_OVERSCAN = 8;
    const NO_SCROLL: ScrollPlace = Object.freeze({ top: 0, height: 0, offset: 0 });
</script>

<!--
    @component
    `Chart.DataTable`: the chart's series as one `table` in a scrolling `div`, the accessible
    alternative to the marks, whatever draws them (it reads the data store, not a painter). Several
    series are joined on x: a row per x, a column per series (and one more per field its data has: a
    range's `base`, right after it), and a row per point where a series has several at one x. Its columns sort (`Chart.DataTableHeader` carries `aria-sort`,
    `Chart.DataTableSort` is its button; `bind:sort`, `defaultSort`, `onsortchange`). Only the rows
    in view are rendered, a million points or ten: `aria-rowcount` and `aria-rowindex` give the
    real size and places, and spacer rows keep the scroll height. Its height (`class`), caption,
    header and cells are the app's; without them it draws the default structure, with the values
    the root's `format` writes. Inside `Chart.Root` it reads the chart's data; beside it, the same
    store through `data`.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import {
        type AxisDescriptor,
        axisValueText,
        type ChartTableColumn,
        chartDataTable,
        type SeriesDescriptor,
        windowRows,
    } from "@fragiola/charts";
    import { untrack } from "svelte";
    import { engineValue, modelValue } from "../runes/internal.svelte.js";
    import { findChartInternal } from "../utils/context.js";
    import { setDataTableContext } from "../utils/data-table-context.js";
    import { plain } from "../utils/plain.svelte.js";
    import {
        attachProps,
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";
    import ChartDataTableHeader from "./chart-data-table-header.svelte";
    import ChartDataTableSort from "./chart-data-table-sort.svelte";

    let {
        seriesIds,
        data: givenData,
        rowHeight,
        overscan = DEFAULT_OVERSCAN,
        sort = $bindable(),
        defaultSort,
        onsortchange,
        caption,
        header,
        children,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartDataTableProps<T> = $props();

    const internal = findChartInternal();
    if (!internal && !untrack(() => givenData)) {
        throw new Error(
            "Chart.DataTable must be inside <Chart.Root> or get `data`",
        );
    }
    const data = $derived(
        (givenData ?? internal?.chart.data) as unknown as ChartData,
    );
    const series = internal
        ? modelValue(internal, (state): readonly SeriesDescriptor[] => state.series)
        : undefined;
    const axes = internal
        ? modelValue(internal, (state): readonly AxisDescriptor[] => state.axes)
        : undefined;

    // the join, kept across appends (a stream extends it by what it appended); any other change,
    // or one made before the table listened, joins again. On the client only: a server render
    // joins once
    const joiner = chartDataTable.joiner();
    let changes = $state(0);

    // the columns: the given series, or the document's, each with its stored fields after it;
    // the same array while they are the same (an append keeps the join it extends)
    let kept: readonly ChartTableColumn[] | undefined;
    const columns = $derived.by((): readonly ChartTableColumn[] => {
        // a change of the data may add a field
        changes;
        const ids = seriesIds === undefined ? undefined : plain(seriesIds);
        kept = chartDataTable.columns(
            ids as readonly string[] | undefined,
            series?.current,
            axes?.current,
            data,
            kept,
        );
        return kept;
    });
    $effect.pre(() => {
        const store = data;
        return untrack(() =>
            store.subscribe((_id, change) =>
                // untracked: the store may be written inside an app's effect
                untrack(() => {
                    joiner.heard(change);
                    changes += 1;
                }),
            ),
        );
    });
    const joined = $derived.by(() => {
        changes;
        return joiner.join(data, columns);
    });

    // until a sort is chosen, the rows follow the axis the first series is laid along; a sort by
    // a series that is not a column is by x, in its direction
    let ownSort: ChartTableSort | undefined = $state.raw(
        untrack(() => plain(defaultSort) as ChartTableSort | undefined),
    );
    let lastSorting: ReturnType<typeof chartDataTable.sort> | undefined;
    const sorting = $derived.by(() => {
        const next = chartDataTable.sort(
            (plain(sort) as ChartTableSort | undefined) ?? ownSort,
            columns,
            axes?.current,
        );
        const before = lastSorting;
        if (
            before &&
            before.column === next.column &&
            before.sort.seriesId === next.sort.seriesId &&
            before.sort.field === next.sort.field &&
            before.sort.direction === next.sort.direction
        ) {
            return before;
        }
        lastSorting = next;
        return next;
    });
    const order = $derived(
        chartDataTable.order(joined, sorting.sort, sorting.column),
    );
    setDataTableContext({
        get sort() {
            return sorting.sort;
        },
        setSort: (next) => {
            ownSort = next;
            // written back when the app gave it (`bind:sort`)
            if (sort !== undefined) sort = next as ChartTableSort<T>;
            onsortchange?.(next as ChartTableSort<T>);
        },
        get columns() {
            return columns;
        },
    });

    // the values the default cells write: the root's `format`, over the axes as drawn (read only
    // when there is a format to write with)
    const axisBy = internal
        ? engineValue(internal, ["view"], (engine) => engine.get("view").axisBy)
        : undefined;
    function write(axisId: string | undefined, value: number): string {
        const format = internal?.format;
        return format
            ? axisValueText(format, axisBy?.current, axes?.current, axisId, value)
            : "";
    }

    // the scroll position, the view's height, and where the rows start in the scrolled content
    // (below the caption and a header that is not sticky: the view's top shows rows only once
    // they are scrolled past)
    let scroll: ScrollPlace = $state.raw(NO_SCROLL);
    const observe = attachProps<HTMLDivElement>((element) => {
        let offset = 0;
        const measure = () => {
            const before = scroll;
            if (
                before.top !== element.scrollTop ||
                before.height !== element.clientHeight ||
                before.offset !== offset
            ) {
                scroll = {
                    top: element.scrollTop,
                    height: element.clientHeight,
                    offset,
                };
            }
        };
        // the rows' start moves only when the table's size does: read then, not on each scroll
        const resized = () => {
            const spacer = element.querySelector(
                '[data-charts-part="data-table-spacer"]',
            );
            offset = spacer
                ? Math.max(
                      0,
                      spacer.getBoundingClientRect().top -
                          element.getBoundingClientRect().top -
                          element.clientTop +
                          element.scrollTop,
                  )
                : 0;
            measure();
        };
        return untrack(() => {
            resized();
            element.addEventListener("scroll", measure, { passive: true });
            const view = element.ownerDocument.defaultView;
            const resize = view?.ResizeObserver
                ? new view.ResizeObserver(resized)
                : undefined;
            resize?.observe(element);
            const table = element.querySelector("table");
            if (table) resize?.observe(table);
            return () => {
                element.removeEventListener("scroll", measure);
                resize?.disconnect();
            };
        });
    });
    const refs = refProps<HTMLDivElement>((element) => {
        ref = element;
    });
    const uid = $props.id();
    const captionId = `charts-caption-${uid.replace(/[^a-zA-Z0-9_-]/g, "")}`;

    const rowCount = $derived(joined.join.rowCount);
    const place = $derived(
        windowRows({
            rowCount,
            rowHeight,
            scrollTop: scroll.top - scroll.offset,
            viewHeight: scroll.height,
            overscan,
        }),
    );
    // a default header needs the chart's names for its columns: beside a chart there is none
    const xName = $derived(
        internal ? chartDataTable.xName(columns, internal.names) : undefined,
    );
    const headerRows = $derived(
        header === null ? 0 : header !== undefined || internal ? 1 : 0,
    );
    const rows = $derived.by(() => {
        const list: { key: number; row: ChartDataTableRow<T> }[] = [];
        for (let position = place.start; position < place.end; position++) {
            list.push({
                key: order.rowAt(position),
                row: chartDataTable.row(
                    joined,
                    order,
                    position,
                    columns,
                ) as ChartDataTableRow<T>,
            });
        }
        return list;
    });
    const captioned = $derived(caption !== undefined && caption !== null);
    const partState = $derived<ChartDataTableState<T>>({
        seriesIds: [
            ...new Set(columns.map((source) => source.seriesId as T["seriesId"])),
        ],
        rowCount,
        start: place.start,
        end: place.end,
        sort: sorting.sort as ChartTableSort<T>,
    });
    const attrs: RenderedProps<HTMLDivElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                "data-charts-part": "data-table",
                // a scrolling region is reached and scrolled by keyboard; its name is the caption
                tabindex: 0,
                ...(captioned
                    ? { role: "region", "aria-labelledby": captionId }
                    : {}),
                ...observe,
                ...refs,
            },
            structural: { overflow: "auto" },
        }),
    );
</script>

{#snippet defaultCells(row: ChartDataTableRow<T>)}
    <th scope="row" data-charts-part="data-table-row-header"
        >{write(columns[0]?.alongAxisId, row.key)}</th
    >
    {#each row.cells as cell, column (`${cell.seriesId}\u0000${cell.field ?? ""}`)}
        <td
            {...dataAttributes({
                "charts-part": "data-table-cell",
                "series-id": cell.seriesId,
                field: cell.field,
                "series-index": columns[column]?.seriesIndex,
                index: cell.index,
                empty: cell.index === undefined,
            })}
        >{write(columns[column]?.valueAxisId, cell.value)}</td>
    {/each}
{/snippet}

{#snippet content()}
    <table data-charts-part="data-table-table" aria-rowcount={rowCount + headerRows}>
        {#if captioned}
            <caption id={captionId} data-charts-part="data-table-caption"
                >{#if typeof caption === "function"}{@render caption()}{:else}{caption}{/if}</caption
            >
        {/if}
        {#if headerRows > 0}
            <thead data-charts-part="data-table-head">
                <tr data-charts-part="data-table-header-row" aria-rowindex={1}>
                    {#if header}
                        {@render header()}
                    {:else}
                        {#if xName === undefined}
                            <!-- a header with no name is no header: a cell, so no `aria-sort` either -->
                            <td
                                data-charts-part="data-table-header"
                                data-axis-id={columns[0]?.alongAxisId}
                                data-sorted={sorting.sort.seriesId === undefined
                                    ? sorting.sort.direction
                                    : undefined}
                            ></td>
                        {:else}
                            <ChartDataTableHeader>
                                <ChartDataTableSort>{xName}</ChartDataTableSort>
                            </ChartDataTableHeader>
                        {/if}
                        {#each columns as source (`${source.seriesId}\u0000${source.field ?? ""}`)}
                            <ChartDataTableHeader seriesId={source.seriesId} field={source.field}>
                                <ChartDataTableSort
                                    >{String(source.field ?? source.seriesId)}</ChartDataTableSort
                                >
                            </ChartDataTableHeader>
                        {/each}
                    {/if}
                </tr>
            </thead>
        {/if}
        <tbody data-charts-part="data-table-body">
            <tr
                aria-hidden="true"
                data-charts-part="data-table-spacer"
                style="height: {place.before}px"
            ></tr>
            {#each rows as entry (entry.key)}
                <tr
                    data-charts-part="data-table-row"
                    data-row={entry.row.row}
                    aria-rowindex={entry.row.row + 1 + headerRows}
                    style="height: {rowHeight}px"
                >
                    {#if children}
                        {@render children(entry.row)}
                    {:else}
                        {@render defaultCells(entry.row)}
                    {/if}
                </tr>
            {/each}
            <tr
                aria-hidden="true"
                data-charts-part="data-table-spacer"
                style="height: {place.after}px"
            ></tr>
        </tbody>
    </table>
{/snippet}

{#if render}
    {@render render({ props: attrs, state: partState, children: content })}
{:else}
    <div {...attrs}>{@render content()}</div>
{/if}
