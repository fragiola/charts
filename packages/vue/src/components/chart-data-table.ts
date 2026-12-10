import {
    type AxisDescriptor,
    axisValueText,
    type ChartData,
    type ChartDataTableRow,
    type ChartTableColumn,
    type ChartTableSort,
    type ChartTypes,
    chartDataTable,
    type SeriesDescriptor,
    windowRows,
} from "@fragiola/charts";
import {
    Comment,
    type ComputedRef,
    computed,
    Fragment,
    h,
    inject,
    onScopeDispose,
    provide,
    shallowRef,
    toRaw,
    useId,
    type VNode,
    type VNodeChild,
    watch,
} from "vue";
import { ChartKey, chartValue, DataTableKey } from "../composables/internal.ts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive.ts";
import {
    dataAttributes,
    elementRef,
    onClient,
    px,
    type RenderSlot,
    renderElement,
} from "../utils/render.ts";
import { ChartDataTableHeader } from "./chart-data-table-header.ts";
import { ChartDataTableSort } from "./chart-data-table-sort.ts";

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

export interface ChartDataTableProps<T extends ChartTypes = ChartTypes>
    extends PrimitiveProps {
    /**
     * the series that are the table's columns, joined on x (default: every series of the
     * chart's document, in order; required beside a chart, with `data`); compared by content
     */
    seriesIds?: readonly T["seriesId"][] | undefined;
    /** the data store, for a table outside `Chart.Root` (inside, the chart's) */
    data?: ChartData<T> | undefined;
    /** every row's height in pixels: the rows are virtualised, so it is fixed */
    rowHeight: number;
    /** rows rendered past each edge of the scrolled view (8) */
    overscan?: number | undefined;
    /**
     * how the rows are sorted, when the app holds it (`v-model:sort`). A sort by a series that is
     * not one of the table's columns is ignored: the rows are sorted by x in its direction, and
     * the x header says so
     */
    sort?: ChartTableSort<T> | undefined;
    /**
     * how the rows are sorted at first (default: by x, ascending; descending when the axis the
     * first series is laid along is `reversed`, so the rows read as the chart does)
     */
    defaultSort?: ChartTableSort<T> | undefined;
    /**
     * the table's caption, the app's words (or the `#caption` slot): rendered in a `caption`,
     * which names the table and the scrolling region around it
     */
    caption?: string | undefined;
}

export interface ChartDataTableSlots<T extends ChartTypes = ChartTypes>
    extends RenderSlot<ChartDataTableState<T>> {
    /**
     * a row's cells: the app's formatted values. Without it: a row header with the x value and a
     * cell per series, written by the root's `format` (empty without one)
     */
    default?: SlotFunction<{ row: ChartDataTableRow<T> }>;
    /**
     * the header row's cells: a `Chart.DataTableHeader` per column (or the app's own `th`); a slot
     * that renders nothing: no header row. Default inside `Chart.Root`: a sortable header per
     * column, labelled with the app's own strings as the default legend is: each series' id, a
     * field's column its field's name as the store holds it (`base`), and for the x column the x field of a chart made from rows, else the x axis' id when the app
     * gave one (an axis with no `id` in the document has a made-up one: its header is a nameless
     * `td`, with no sort button; give the slot to name it)
     */
    header?: SlotFunction<Record<never, never>>;
    /** the table's caption, instead of the `caption` prop */
    caption?: SlotFunction<Record<never, never>>;
}

/**
 * The events of `Chart.DataTable`: a `Chart.DataTableSort` was activated, with the sort it asks
 * for (`v-model:sort`, and `@sort-change`).
 */
export type ChartDataTableEmits<T extends ChartTypes = ChartTypes> = {
    "update:sort": (sort: ChartTableSort<T>) => void;
    sortChange: (sort: ChartTableSort<T>) => void;
};

const DEFAULT_OVERSCAN = 8;
const NO_SCROLL: ScrollPlace = Object.freeze({ top: 0, height: 0, offset: 0 });

/** The scroll position, the view's height and where the rows start in the scrolled content. */
interface ScrollPlace {
    readonly top: number;
    readonly height: number;
    readonly offset: number;
}

/** Whether a slot rendered anything: not only comments (a `v-if` that is false) or nothing. */
function rendered(nodes: readonly VNode[] | undefined): boolean {
    return (
        nodes?.some(
            (node) =>
                node.type !== Comment &&
                (node.type !== Fragment ||
                    rendered(node.children as VNode[] | undefined)),
        ) ?? false
    );
}

/**
 * `Chart.DataTable`: the chart's series as one `table` in a scrolling `div`, the accessible
 * alternative to the marks, whatever draws them (it reads the data store, not a painter).
 * Several series are joined on x: a row per x, a column per series (and one more per field its
 * data has: a range's `base`, right after it), and a row per point where a series has several at
 * one x. Its columns sort (`Chart.DataTableHeader` carries `aria-sort`,
 * `Chart.DataTableSort` is its button; `v-model:sort`, `default-sort`, `@sort-change`). Only the
 * rows in view are rendered, a million points or ten: `aria-rowcount` and `aria-rowindex` give
 * the real size and places, and spacer rows keep the scroll height. Its height (`class`),
 * caption, header and cells are the app's; without them it draws the default structure, with
 * the values the root's `format` writes. Inside `Chart.Root` it reads the chart's data; beside
 * it, the same store through `data`.
 */
export const ChartDataTable: ChartComponent<
    ChartDataTableProps,
    ChartDataTableSlots,
    ChartDataTableEmits
> = definePrimitive<
    ChartDataTableProps,
    ChartDataTableSlots,
    ChartDataTableEmits
>(
    "DataTable",
    [
        "seriesIds",
        "data",
        "rowHeight",
        "overscan",
        "sort",
        "defaultSort",
        "caption",
        "as",
    ],
    (props, { attrs, slots, emit }) => {
        const internal = inject(ChartKey, null);
        if (!props.data && !internal) {
            throw new Error(
                "Chart.DataTable must be inside <Chart.Root> or get `data`",
            );
        }
        const data = computed(
            () =>
                toRaw(props.data) ??
                (internal?.current.value.data as ChartData),
        );
        const series: ComputedRef<readonly SeriesDescriptor[] | undefined> =
            internal
                ? chartValue(
                      internal,
                      ["model"],
                      (chart) => chart.model.get("chart-state").series,
                      Object.is,
                  )
                : computed(() => undefined);
        const axes: ComputedRef<readonly AxisDescriptor[] | undefined> =
            internal
                ? chartValue(
                      internal,
                      ["model"],
                      (chart) => chart.model.get("chart-state").axes,
                      Object.is,
                  )
                : computed(() => undefined);

        // the columns: the given series, or the document's, each with its stored fields after
        // it; the same array while they are the same (an append keeps the join it extends)
        const columns = computed((previous?: readonly ChartTableColumn[]) => {
            // a change of the data may add a field
            changes.value;
            return chartDataTable.columns(
                toRaw(props.seriesIds),
                series.value,
                axes.value,
                data.value,
                previous,
            );
        });

        // the join, kept across appends (a stream extends it by what it appended); any other
        // change, or one made before the table listened, joins again
        const joiner = chartDataTable.joiner();
        const changes = shallowRef(0);
        onClient(() => {
            const stop = watch(
                data,
                (store, _, onCleanup) => {
                    onCleanup(
                        store.subscribe((_id, change) => {
                            joiner.heard(change);
                            changes.value++;
                        }),
                    );
                },
                { immediate: true },
            );
            onScopeDispose(stop);
        });
        const joined = computed(() => {
            changes.value;
            return joiner.join(data.value, columns.value);
        });

        // until a sort is chosen, the rows follow the axis the first series is laid along; a
        // sort by a series that is not a column is by x, in its direction
        const ownSort = shallowRef(toRaw(props.defaultSort));
        const sorting = computed(
            (previous?: ReturnType<typeof chartDataTable.sort>) => {
                const next = chartDataTable.sort(
                    toRaw(props.sort) ?? ownSort.value,
                    columns.value,
                    axes.value,
                );
                return previous &&
                    previous.column === next.column &&
                    previous.sort.seriesId === next.sort.seriesId &&
                    previous.sort.field === next.sort.field &&
                    previous.sort.direction === next.sort.direction
                    ? previous
                    : next;
            },
        );
        const order = computed(() =>
            chartDataTable.order(
                joined.value,
                sorting.value.sort,
                sorting.value.column,
            ),
        );
        provide(DataTableKey, {
            sort: () => sorting.value.sort,
            setSort: (next) => {
                ownSort.value = next;
                emit("update:sort", next);
                emit("sortChange", next);
            },
            columns: () => columns.value,
        });

        // the values the default cells write: the root's `format`, over the axes as drawn (read
        // only when there is a format to write with)
        const axisBy = internal
            ? chartValue(
                  internal,
                  ["view"],
                  (chart) => chart.engine.get("view").axisBy,
                  Object.is,
              )
            : undefined;
        const write = (axisId: string | undefined, value: number): string =>
            axisValueText(
                internal?.format(),
                axisBy?.value,
                axes.value,
                axisId,
                value,
            );
        const defaultCells = (row: ChartDataTableRow): VNode[] => {
            const sources = columns.value;
            return [
                h(
                    "th",
                    {
                        scope: "row",
                        "data-charts-part": "data-table-row-header",
                    },
                    write(sources[0]?.alongAxisId, row.key),
                ),
                ...row.cells.map((cell, column) =>
                    h(
                        "td",
                        {
                            key: `${cell.seriesId}\u0000${cell.field ?? ""}`,
                            ...dataAttributes({
                                "charts-part": "data-table-cell",
                                "series-id": cell.seriesId,
                                field: cell.field,
                                "series-index": sources[column]?.seriesIndex,
                                index: cell.index,
                                empty: cell.index === undefined,
                            }),
                        },
                        write(sources[column]?.valueAxisId, cell.value),
                    ),
                ),
            ];
        };

        // the scroll position, the view's height, and where the rows start in the scrolled
        // content (below the caption and a header that is not sticky: the view's top shows rows
        // only once they are scrolled past)
        const scroll = shallowRef<ScrollPlace>(NO_SCROLL);
        const attach = elementRef((node) => {
            const element = node as HTMLElement;
            let offset = 0;
            const measure = () => {
                const before = scroll.value;
                if (
                    before.top !== element.scrollTop ||
                    before.height !== element.clientHeight ||
                    before.offset !== offset
                ) {
                    scroll.value = {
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
        const captionId = useId();

        return () => {
            const sources = columns.value;
            const { join } = joined.value;
            const { sort } = sorting.value;
            const rowCount = join.rowCount;
            const rowHeight = props.rowHeight;
            const { start, end, before, after } = windowRows({
                rowCount,
                rowHeight,
                scrollTop: scroll.value.top - scroll.value.offset,
                viewHeight: scroll.value.height,
                overscan: props.overscan ?? DEFAULT_OVERSCAN,
            });

            // the header: the app's, or inside a chart the default one, named with the app's
            // own strings (beside a chart there are none)
            let headerCells: VNodeChild = null;
            if (slots.header) {
                const nodes = slots.header({});
                headerCells = rendered(nodes) ? nodes : null;
            } else if (internal) {
                const first = sources[0];
                const xName = chartDataTable.xName(sources, internal.names());
                headerCells = [
                    xName === undefined
                        ? // a header with no name is no header: a cell, so no `aria-sort` either
                          h("td", {
                              "data-charts-part": "data-table-header",
                              "data-axis-id": first?.alongAxisId,
                              "data-sorted":
                                  sort.seriesId === undefined
                                      ? sort.direction
                                      : undefined,
                          })
                        : h(ChartDataTableHeader, null, () => [
                              h(ChartDataTableSort, null, () => xName),
                          ]),
                    ...sources.map((source) =>
                        h(
                            ChartDataTableHeader,
                            {
                                key: `${source.seriesId}\u0000${source.field ?? ""}`,
                                seriesId: source.seriesId,
                                field: source.field,
                            },
                            () => [
                                h(ChartDataTableSort, null, () =>
                                    String(source.field ?? source.seriesId),
                                ),
                            ],
                        ),
                    ),
                ];
            }
            const headerRows = headerCells ? 1 : 0;

            const rows: VNode[] = [];
            const currentOrder = order.value;
            for (let position = start; position < end; position++) {
                const row = chartDataTable.row(
                    joined.value,
                    currentOrder,
                    position,
                    sources,
                );
                rows.push(
                    h(
                        "tr",
                        {
                            key: currentOrder.rowAt(position),
                            "data-charts-part": "data-table-row",
                            "data-row": position,
                            "aria-rowindex": position + 1 + headerRows,
                            style: { height: px(rowHeight) },
                        },
                        slots.default
                            ? slots.default({ row })
                            : defaultCells(row),
                    ),
                );
            }

            const captioned =
                slots.caption !== undefined || props.caption !== undefined;
            const state: ChartDataTableState = {
                seriesIds: [
                    ...new Set(sources.map((source) => source.seriesId)),
                ],
                rowCount,
                start,
                end,
                sort,
            };
            return renderElement({
                tag: "div",
                as: props.as,
                attrs,
                render: slots.render,
                state,
                ref: attach,
                props: {
                    "data-charts-part": "data-table",
                    // a scrolling region is reached and scrolled by keyboard; its name is the
                    // caption
                    tabindex: 0,
                    ...(captioned
                        ? { role: "region", "aria-labelledby": captionId }
                        : {}),
                },
                style: { overflow: "auto" },
                children: () =>
                    h(
                        "table",
                        {
                            "data-charts-part": "data-table-table",
                            "aria-rowcount": rowCount + headerRows,
                        },
                        [
                            captioned
                                ? h(
                                      "caption",
                                      {
                                          id: captionId,
                                          "data-charts-part":
                                              "data-table-caption",
                                      },
                                      slots.caption
                                          ? slots.caption({})
                                          : props.caption,
                                  )
                                : null,
                            headerCells
                                ? h(
                                      "thead",
                                      { "data-charts-part": "data-table-head" },
                                      h(
                                          "tr",
                                          {
                                              "data-charts-part":
                                                  "data-table-header-row",
                                              "aria-rowindex": 1,
                                          },
                                          headerCells as VNode[],
                                      ),
                                  )
                                : null,
                            h(
                                "tbody",
                                { "data-charts-part": "data-table-body" },
                                [
                                    h("tr", {
                                        "aria-hidden": "true",
                                        "data-charts-part": "data-table-spacer",
                                        style: { height: px(before) },
                                    }),
                                    ...rows,
                                    h("tr", {
                                        "aria-hidden": "true",
                                        "data-charts-part": "data-table-spacer",
                                        style: { height: px(after) },
                                    }),
                                ],
                            ),
                        ],
                    ),
            });
        };
    },
    { emits: ["update:sort", "sortChange"] },
);
