import {
    appendJoin,
    barOrientation,
    type ChartData,
    type ChartState,
    type ChartTypes,
    joinSeries,
    orderRows,
    type SeriesJoin,
    type SortDirection,
    storedColumn,
    type TableColumn,
    windowRows,
} from "@fragiola/charts";
import * as React from "react";
import {
    ChartContext,
    type ChartContextValue,
    ColumnNamesContext,
    type DataTableColumn,
    DataTableContext,
    type DataTableContextValue,
} from "../hooks/internal.ts";
import { useChartSelector } from "../hooks/use-chart-selector.ts";
import {
    dataAttributes,
    type HtmlPartProps,
    useRenderElement,
} from "../utils/use-render.ts";
import { ChartDataTableHeader } from "./chart-data-table-header.tsx";
import { ChartDataTableSort } from "./chart-data-table-sort.tsx";
import { ChartDataTableValues } from "./chart-data-table-values.tsx";

/** How a data table is sorted: by its x column, or by one series' values. */
export interface ChartTableSort<T extends ChartTypes = ChartTypes> {
    /** the series whose values order the rows; absent: the x column */
    readonly seriesId?: T["seriesId"];
    readonly direction: SortDirection;
}

/** One series' cell on a row of the data table. */
export interface ChartDataTableCell<T extends ChartTypes = ChartTypes> {
    readonly seriesId: T["seriesId"];
    /** the index of the series' point on this row; undefined: it has none at this x */
    readonly index: number | undefined;
    /**
     * the point's value: its `y`, or its `x` for a horizontal bar (whose categories are on y);
     * `NaN` when there is no point
     */
    readonly value: number;
}

/** A row of the data table: one key, and each series' point there. */
export interface ChartDataTableRow<T extends ChartTypes = ChartTypes> {
    /** the row's place in the table as it is sorted, from 0 */
    readonly row: number;
    /**
     * the value the series are joined on: their `x`, or their `y` for horizontal bars (bars: their
     * category's index)
     */
    readonly key: number;
    /** a cell per series, in the table's column order */
    readonly cells: readonly ChartDataTableCell<T>[];
}

/** The data table's state: its columns, the rows there are and the ones rendered now. */
export interface ChartDataTableState<T extends ChartTypes = ChartTypes> {
    /** the series that are its columns, in order */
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
         * chart's document, in order; required beside a chart, with `data`). Keep the array
         * stable, or its content the same
         */
        seriesIds?: readonly T["seriesId"][];
        /** the data store, for a table outside `Chart.Root` (inside, the chart's) */
        data?: ChartData<T>;
        /** every row's height in pixels: the rows are virtualised, so it is fixed */
        rowHeight: number;
        /** rows rendered past each edge of the scrolled view (8) */
        overscan?: number;
        /**
         * how the rows are sorted, when the app holds it (with `onSortChange`). A sort by a
         * series that is not one of the table's columns is ignored: the rows are sorted by x in
         * its direction, and the x header says so
         */
        sort?: ChartTableSort<T>;
        /**
         * how the rows are sorted at first (default: by x, ascending; descending when the axis
         * the first series is laid along is `reversed`, so the rows read as the chart does)
         */
        defaultSort?: ChartTableSort<T>;
        /** a `Chart.DataTableSort` was activated: the sort it asks for */
        onSortChange?: (sort: ChartTableSort<T>) => void;
        /**
         * the table's caption, the app's words: rendered in a `caption`, which names the table
         * and the scrolling region around it
         */
        caption?: React.ReactNode;
        /**
         * the header row's cells: a `Chart.DataTableHeader` per column (or the app's own `th`);
         * `null` for no header row. Default inside `Chart.Root`: a sortable header per column,
         * labelled with the app's own strings as the default legend is: each series' id, and
         * for the x column the x field of a chart made from rows, else the x axis' id when the
         * app gave one (an axis with no `id` in the document has a made-up one: its header is a
         * nameless `td`, with no sort button; pass `header` to name it)
         */
        header?: React.ReactNode;
        /**
         * a row's cells: the app's formatted values. Default: a row header with the x value and
         * a cell per series, written by the root's `format` (empty without one)
         */
        children?: (row: ChartDataTableRow<T>) => React.ReactNode;
    };

const DEFAULT_OVERSCAN = 8;
const BY_X: ChartTableSort = Object.freeze({ direction: "ascending" });
const BY_X_DESCENDING: ChartTableSort = Object.freeze({
    direction: "descending",
});
const NO_SERIES: readonly string[] = Object.freeze([]);
const NO_SCROLL: ScrollPlace = Object.freeze({ top: 0, height: 0, offset: 0 });

/** The scroll position, the view's height and where the rows start in the scrolled content. */
interface ScrollPlace {
    readonly top: number;
    readonly height: number;
    readonly offset: number;
}

/** The last join a table made, and what it was made of: what an append extends. */
interface LastJoin {
    readonly data: ChartData;
    readonly sources: readonly DataTableColumn[];
    /** each column's series as it was joined: a store's series is a new object at each change */
    readonly lineages: readonly (object | undefined)[];
    readonly lengths: readonly number[];
    /** the store's revision, and the changes the table had heard of, when it joined */
    readonly revision: number;
    readonly heard: number;
    readonly join: SeriesJoin;
}

const selectSeries = (state: ChartState) => state.series;
const selectAxes = (state: ChartState) => state.axes;

/**
 * `Chart.DataTable`: the chart's series as one `table` in a scrolling `div`, the accessible
 * alternative to the marks, whatever draws them (it reads the data store, not a painter).
 * Several series are joined on x: a row per x, a column per series, and a row per point where a
 * series has several at one x. Its columns sort (`Chart.DataTableHeader` carries `aria-sort`,
 * `Chart.DataTableSort` is its button; `sort` / `defaultSort` / `onSortChange`). Only the rows
 * in view are rendered, a million points or ten: `aria-rowcount` and `aria-rowindex` give the
 * real size and places, and spacer rows keep the scroll height. Its height (`className`),
 * caption, header and cells are the app's; without them it draws the default structure, with
 * the values the root's `format` writes. Inside `Chart.Root` it reads the chart's data; beside
 * it, the same store through `data`.
 */
export function ChartDataTable<T extends ChartTypes = ChartTypes>(
    props: ChartDataTableProps<T>,
): React.ReactElement {
    const {
        seriesIds: givenIds,
        data: givenData,
        rowHeight,
        overscan = DEFAULT_OVERSCAN,
        sort: controlledSort,
        defaultSort,
        onSortChange,
        caption,
        header,
        children,
        ...rest
    } = props as unknown as ChartDataTableProps;
    const context = React.useContext(ChartContext);
    const names = React.useContext(ColumnNamesContext);
    const data = givenData ?? context?.data;
    if (!data) {
        throw new Error(
            "Chart.DataTable must be inside <Chart.Root> or get `data`",
        );
    }
    const chart = { chart: context as ChartContextValue | null };
    const series = useChartSelector(selectSeries, chart);
    const axes = useChartSelector(selectAxes, chart);

    // the columns: the given series, or the document's, with what the join needs of each
    const idsKey = (givenIds ?? NO_SERIES).join("\u0000");
    const fromDocument = givenIds === undefined;
    // biome-ignore lint/correctness/useExhaustiveDependencies: the ids are compared by content
    const sources = React.useMemo((): readonly DataTableColumn[] => {
        const ids = givenIds ?? series?.map((entry) => entry.id) ?? NO_SERIES;
        return ids.map((seriesId) => {
            const place = series?.findIndex((entry) => entry.id === seriesId);
            const descriptor =
                place === undefined || place < 0 ? undefined : series?.[place];
            const bar = descriptor?.kind === "bar";
            const horizontal =
                bar &&
                descriptor !== undefined &&
                barOrientation(descriptor, axes ?? []) === "horizontal";
            return {
                seriesId,
                seriesIndex: descriptor ? (place as number) + 1 : undefined,
                byIndex: bar,
                values: horizontal ? "x" : "y",
                alongAxisId: horizontal
                    ? descriptor?.yAxisId
                    : descriptor?.xAxisId,
                valueAxisId: horizontal
                    ? descriptor?.xAxisId
                    : descriptor?.yAxisId,
            };
        });
    }, [idsKey, fromDocument, series, axes]);

    // whether the data changed since the last join by more than appends at the end: a set, an
    // update, a deletion or a dropped head joins again; appends only extend the join
    const rejoin = React.useRef(true);
    // the changes heard: one made before the table listened (between its first render and its
    // subscription) is unknown, and joins again
    const heard = React.useRef(0);
    const subscribe = React.useCallback(
        (notify: () => void) =>
            data.subscribe((_, change) => {
                heard.current += 1;
                if (change.kind !== "append" || change.dropped > 0) {
                    rejoin.current = true;
                }
                notify();
            }),
        [data],
    );
    const readRevision = () => data.revision();
    const revision = React.useSyncExternalStore(
        subscribe,
        readRevision,
        readRevision,
    );

    // the join: over the store's own columns, made again only when the data changed by more
    // than appends (a stream extends it by what it appended)
    const last = React.useRef<LastJoin | null>(null);
    // biome-ignore lint/correctness/useExhaustiveDependencies: the revision is the data's change
    const joined = React.useMemo(() => {
        const values: (Float64Array | undefined)[] = [];
        const lineages: (object | undefined)[] = [];
        const columns: TableColumn[] = sources.map((source) => {
            const own = data.get(source.seriesId);
            lineages.push(own?.lineage);
            values.push(own?.[source.values]);
            return own ? storedColumn(own, source.byIndex) : { length: 0 };
        });
        const before = last.current;
        const extended =
            !rejoin.current &&
            before !== null &&
            before.data === data &&
            before.sources === sources &&
            lineages.every((own, column) => own === before.lineages[column]) &&
            data.revision() - before.revision === heard.current - before.heard
                ? appendJoin(before.join, columns, before.lengths)
                : undefined;
        const join = extended ?? joinSeries(columns);
        rejoin.current = false;
        last.current = {
            data,
            sources,
            lineages,
            lengths: columns.map((column) => column.length),
            revision: data.revision(),
            heard: heard.current,
            join,
        };
        return { join, values };
    }, [data, sources, revision]);

    const [ownSort, setOwnSort] = React.useState<ChartTableSort | undefined>(
        defaultSort,
    );
    // until a sort is chosen, the rows follow the axis the first series is laid along: a
    // reversed axis reads from its larger values, and so does the table
    const alongAxisId = sources[0]?.alongAxisId;
    const alongReversed =
        axes?.find((axis) => axis.id === alongAxisId)?.reversed === true;
    const asked =
        controlledSort ?? ownSort ?? (alongReversed ? BY_X_DESCENDING : BY_X);
    const sortColumn =
        asked.seriesId === undefined
            ? -1
            : sources.findIndex((source) => source.seriesId === asked.seriesId);
    // a sort by a series that is not a column is ignored: the rows are sorted by x, in its
    // direction, and the x header says so (the state's `sort` is the one followed)
    const sort = React.useMemo(
        (): ChartTableSort =>
            asked.seriesId !== undefined && sortColumn < 0
                ? { direction: asked.direction }
                : asked,
        [asked, sortColumn],
    );
    const order = React.useMemo(() => {
        const values = joined.values[sortColumn];
        return orderRows(
            joined.join,
            sort.direction,
            values ? { column: sortColumn, values } : undefined,
        );
    }, [joined, sortColumn, sort.direction]);

    const changeRef = React.useRef(onSortChange);
    changeRef.current = onSortChange;
    const setSort = React.useCallback((next: ChartTableSort) => {
        setOwnSort(next);
        changeRef.current?.(next);
    }, []);
    const tableContext = React.useMemo(
        (): DataTableContextValue => ({
            sort,
            setSort,
            columns: sources,
        }),
        [sort, setSort, sources],
    );

    // the scroll position, the view's height, and where the rows start in the scrolled content
    // (below the caption and a header that is not sticky: the view's top shows rows only once
    // they are scrolled past)
    const [scroll, setScroll] = React.useState(NO_SCROLL);
    const observe = React.useCallback((element: HTMLDivElement | null) => {
        if (!element) return;
        let offset = 0;
        const measure = () =>
            setScroll((before) =>
                before.top === element.scrollTop &&
                before.height === element.clientHeight &&
                before.offset === offset
                    ? before
                    : {
                          top: element.scrollTop,
                          height: element.clientHeight,
                          offset,
                      },
            );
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
    }, []);

    const { join } = joined;
    const rowCount = join.rowCount;
    const { start, end, before, after } = windowRows({
        rowCount,
        rowHeight,
        scrollTop: scroll.top - scroll.offset,
        viewHeight: scroll.height,
        overscan,
    });
    // a default header needs the chart's names for its columns: beside a chart there is none
    // the x column's name: the rows' field, or the axis id the app gave; none for an axis the
    // model named (its header is then a nameless cell, with no sort button)
    const first = sources[0];
    const xName =
        first &&
        (names?.fields?.get(first.seriesId) ??
            (first.alongAxisId && (!names || names.axes.has(first.alongAxisId))
                ? first.alongAxisId
                : undefined));
    const headerCells =
        header !== undefined ? (
            header
        ) : context ? (
            <>
                {xName === undefined ? (
                    // a header with no name is no header: a cell, so no `aria-sort` either
                    <td
                        data-charts-part="data-table-header"
                        data-axis-id={first?.alongAxisId}
                        data-sorted={
                            sort.seriesId === undefined
                                ? sort.direction
                                : undefined
                        }
                    />
                ) : (
                    <ChartDataTableHeader>
                        <ChartDataTableSort>{xName}</ChartDataTableSort>
                    </ChartDataTableHeader>
                )}
                {sources.map((source) => (
                    <ChartDataTableHeader
                        key={source.seriesId}
                        seriesId={source.seriesId}
                    >
                        <ChartDataTableSort>
                            {source.seriesId}
                        </ChartDataTableSort>
                    </ChartDataTableHeader>
                ))}
            </>
        ) : null;
    const headerRows = headerCells ? 1 : 0;
    const captionId = React.useId();

    const rows: React.ReactNode[] = [];
    for (let position = start; position < end; position++) {
        const at = order.rowAt(position);
        const cells = sources.map((source, column): ChartDataTableCell => {
            const index = join.indexes[
                at * join.columnCount + column
            ] as number;
            return {
                seriesId: source.seriesId,
                index: index < 0 ? undefined : index,
                value:
                    index < 0
                        ? Number.NaN
                        : ((joined.values[column]?.[index] as
                              | number
                              | undefined) ?? Number.NaN),
            };
        });
        const row: ChartDataTableRow = {
            row: position,
            key: join.keys[at] as number,
            cells,
        };
        rows.push(
            <tr
                key={at}
                data-charts-part="data-table-row"
                data-row={position}
                aria-rowindex={position + 1 + headerRows}
                style={{ height: rowHeight }}
            >
                {children ? (
                    children(row)
                ) : (
                    <ChartDataTableValues
                        row={row}
                        columns={sources}
                        chart={context}
                    />
                )}
            </tr>,
        );
    }

    return useRenderElement("div", rest, {
        state: {
            seriesIds: sources.map((source) => source.seriesId),
            rowCount,
            start,
            end,
            sort,
        },
        ref: observe,
        props: {
            ...dataAttributes({ "charts-part": "data-table" }),
            // a scrolling region is reached and scrolled by keyboard; its name is the caption
            tabIndex: 0,
            ...(caption !== undefined && caption !== null
                ? { role: "region", "aria-labelledby": captionId }
                : {}),
            children: (
                <DataTableContext.Provider value={tableContext}>
                    <table
                        data-charts-part="data-table-table"
                        aria-rowcount={rowCount + headerRows}
                    >
                        {caption !== undefined && caption !== null ? (
                            <caption
                                id={captionId}
                                data-charts-part="data-table-caption"
                            >
                                {caption}
                            </caption>
                        ) : null}
                        {headerCells ? (
                            <thead data-charts-part="data-table-head">
                                <tr
                                    data-charts-part="data-table-header-row"
                                    aria-rowindex={1}
                                >
                                    {headerCells}
                                </tr>
                            </thead>
                        ) : null}
                        <tbody data-charts-part="data-table-body">
                            <tr
                                aria-hidden
                                data-charts-part="data-table-spacer"
                                style={{ height: before }}
                            />
                            {rows}
                            <tr
                                aria-hidden
                                data-charts-part="data-table-spacer"
                                style={{ height: after }}
                            />
                        </tbody>
                    </table>
                </DataTableContext.Provider>
            ),
        },
        style: { overflow: "auto" },
    });
}
