import {
    type ChartData,
    type ChartDataTableRow,
    type ChartState,
    type ChartTableColumn,
    type ChartTableSort,
    type ChartTypes,
    chartDataTable,
    windowRows,
} from "@fragiola/charts";
import * as React from "react";
import {
    ChartContext,
    type ChartContextValue,
    ColumnNamesContext,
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
         * labelled with the app's own strings as the default legend is: each series' id, a
         * field's column its field's name as the store holds it (`base`), and for the x column the x field of a chart made from rows, else the x axis' id when the
         * app gave one (an axis with no `id` in the document has a made-up one: its header is a
         * nameless `td`, with no sort button; pass `header` to name it)
         */
        header?: React.ReactNode;
        /**
         * a row's cells: the app's formatted values. Default: a row header with the x value and
         * a cell per column (`data-field` on a field's), written by the root's `format` (empty
         * without one)
         */
        children?: (row: ChartDataTableRow<T>) => React.ReactNode;
    };

const DEFAULT_OVERSCAN = 8;
const NO_SERIES: readonly string[] = Object.freeze([]);
const NO_SCROLL: ScrollPlace = Object.freeze({ top: 0, height: 0, offset: 0 });

/** The scroll position, the view's height and where the rows start in the scrolled content. */
interface ScrollPlace {
    readonly top: number;
    readonly height: number;
    readonly offset: number;
}

const selectSeries = (state: ChartState) => state.series;
const selectAxes = (state: ChartState) => state.axes;

/**
 * `Chart.DataTable`: the chart's series as one `table` in a scrolling `div`, the accessible
 * alternative to the marks, whatever draws them (it reads the data store, not a painter).
 * Several series are joined on x: a row per x, a column per series (and one more per field its
 * data has: a range's `base`, right after it), and a row per point where a series has several at
 * one x. Its columns sort (`Chart.DataTableHeader` carries `aria-sort`,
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
    // the join, kept across appends (a stream extends it by what it appended); any other
    // change, or one made before the table listened, joins again
    const [joiner] = React.useState(chartDataTable.joiner);
    const subscribe = React.useCallback(
        (notify: () => void) =>
            data.subscribe((_, change) => {
                joiner.heard(change);
                notify();
            }),
        [data, joiner],
    );
    const readRevision = () => data.revision();
    const revision = React.useSyncExternalStore(
        subscribe,
        readRevision,
        readRevision,
    );
    // the columns: a series' values and its stored fields after them; the same array while
    // they are the same (an append keeps the join it extends)
    const kept = React.useRef<readonly ChartTableColumn[] | undefined>(
        undefined,
    );
    // biome-ignore lint/correctness/useExhaustiveDependencies: the ids are compared by content; a data change may add a field
    const sources = React.useMemo((): readonly ChartTableColumn[] => {
        kept.current = chartDataTable.columns(
            givenIds,
            series,
            axes,
            data,
            kept.current,
        );
        return kept.current;
    }, [idsKey, fromDocument, series, axes, data, revision]);
    // biome-ignore lint/correctness/useExhaustiveDependencies: the revision is the data's change
    const joined = React.useMemo(
        () => joiner.join(data, sources),
        [joiner, data, sources, revision],
    );

    const [ownSort, setOwnSort] = React.useState<ChartTableSort | undefined>(
        defaultSort,
    );
    // until a sort is chosen, the rows follow the axis the first series is laid along; a sort
    // by a series that is not a column is by x, in its direction (the state's `sort` is the one
    // followed)
    const asked = controlledSort ?? ownSort;
    const { sort, column: sortColumn } = React.useMemo(
        () => chartDataTable.sort(asked, sources, axes),
        [asked, sources, axes],
    );
    const order = React.useMemo(
        () => chartDataTable.order(joined, sort, sortColumn),
        [joined, sort, sortColumn],
    );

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
    const first = sources[0];
    const xName = chartDataTable.xName(sources, names);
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
                        key={`${source.seriesId}\u0000${source.field ?? ""}`}
                        seriesId={source.seriesId}
                        {...(source.field !== undefined
                            ? { field: source.field }
                            : {})}
                    >
                        <ChartDataTableSort>
                            {source.field ?? source.seriesId}
                        </ChartDataTableSort>
                    </ChartDataTableHeader>
                ))}
            </>
        ) : null;
    const headerRows = headerCells ? 1 : 0;
    // a series once, however many of its fields are columns
    const seriesIds = React.useMemo(
        () => [...new Set(sources.map((source) => source.seriesId))],
        [sources],
    );
    const captionId = React.useId();

    const rows: React.ReactNode[] = [];
    for (let position = start; position < end; position++) {
        const row = chartDataTable.row(joined, order, position, sources);
        rows.push(
            <tr
                key={order.rowAt(position)}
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
            seriesIds,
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
