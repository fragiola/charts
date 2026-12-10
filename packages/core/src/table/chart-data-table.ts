// The rules a data table (`Chart.DataTable`, in every adapter) follows: its columns from the
// chart's series, the app's own names for its x column, the sort it follows, the join it keeps
// (extended by appends, made again on any other change) and the rows it shows. Moved from
// packages/react's data table (Epic #43), so the adapters render and wire only.
import type { ChartData, DataChange } from "../data/create-chart-data.ts";
import { shownFieldsOf } from "../data/shown-fields.ts";
import type { ChartSource } from "../defaults/chart-source.ts";
import { barIntervalOf } from "../model/bar-interval-of.ts";
import { seriesOrientation } from "../model/bar-orientation.ts";
import type {
    AxisDescriptor,
    ChartDocument,
    ChartTypes,
    SeriesDescriptor,
} from "../model/chart-types.ts";
import {
    appendJoin,
    joinSeries,
    type SeriesJoin,
    type TableColumn,
} from "./join-series.ts";
import { orderRows, type RowOrder, type SortDirection } from "./order-rows.ts";
import { storedColumn } from "./stored-column.ts";

/** How a data table is sorted: by its x column, or by one series' values (or one of its fields). */
export interface ChartTableSort<T extends ChartTypes = ChartTypes> {
    /** the series whose values order the rows; absent: the x column */
    readonly seriesId?: T["seriesId"];
    /** the series' field whose values order the rows (`"base"`); absent: its values */
    readonly field?: string;
    readonly direction: SortDirection;
}

/** One column's cell on a row of the data table: a series' value, or one of its fields'. */
export interface ChartDataTableCell<T extends ChartTypes = ChartTypes> {
    readonly seriesId: T["seriesId"];
    /** the store field the cell holds (`"base"`, `data-field`); absent: the series' value */
    readonly field?: string;
    /** the index of the series' point on this row; undefined: it has none at this x */
    readonly index: number | undefined;
    /**
     * the point's value: its `y`, or its `x` for a horizontal bar or rule (whose categories are
     * on y), or
     * its `field`'s; `NaN` when there is no point
     */
    readonly value: number;
}

/** A row of the data table: one key, and each series' point there. */
export interface ChartDataTableRow<T extends ChartTypes = ChartTypes> {
    /** the row's place in the table as it is sorted, from 0 */
    readonly row: number;
    /**
     * the value the series are joined on: their `x`, or their `y` for horizontal bars and rules
     * (bars: their category's index)
     */
    readonly key: number;
    /** a cell per series, in the table's column order */
    readonly cells: readonly ChartDataTableCell<T>[];
}

/**
 * A column of a data table: what the table needs of its series' descriptor. A series is a column
 * of its values, and one more per field it shows (`shownFieldsOf`: `fields.base` of a range,
 * ...), right after it.
 */
export interface ChartTableColumn<T extends ChartTypes = ChartTypes> {
    readonly seriesId: T["seriesId"];
    /** the store field the column holds (`"base"`); absent: the series' values */
    readonly field?: string;
    /** the series' place among the chart's series, from 1; undefined beside a chart */
    readonly seriesIndex: number | undefined;
    /** a bar on a band axis: joined on its points' indexes (its categories) */
    readonly byIndex: boolean;
    /** a horizontal bar's (a horizontal rule's) values are its `x`, joined on its `y` */
    readonly values: "x" | "y";
    /** the axes its join values and its values are on, when the chart is known */
    readonly alongAxisId: T["axisId"] | undefined;
    readonly valueAxisId: T["axisId"] | undefined;
}

/**
 * The app's own names for a data table's x column: the field each series of a chart made from
 * rows is placed along (its `x`; a horizontal bar's `y`), by series id; and the axis ids the
 * chart's document named (an axis it gave no `id` has one the model made up, which is no name of
 * the app's).
 */
export interface ChartTableNames {
    readonly fields: ReadonlyMap<string, string> | null;
    readonly axes: ReadonlySet<string>;
}

/**
 * A data table's join (one join column per series), and each table column's values (a series'
 * `y`, a horizontal bar's `x`, a field's column) and its series' column in the join.
 */
export interface ChartTableJoin {
    readonly join: SeriesJoin;
    readonly values: readonly (Float64Array | undefined)[];
    /** each table column's column in the join: its series' */
    readonly joinColumns: readonly number[];
}

/** What a column header shows of the table. */
export interface ChartTableHeader<T extends ChartTypes = ChartTypes> {
    readonly seriesIndex: number | undefined;
    /** the axis of the column's values: the x column's is the one the series are joined on */
    readonly axisId: T["axisId"] | undefined;
    /** how the table is sorted by this column; undefined: it is sorted by another */
    readonly sorted: SortDirection | undefined;
}

/**
 * A data table's join, kept across its store's changes: appends at the end extend it, any other
 * change (a set, an update, a deletion, a dropped head) joins again.
 */
export interface ChartTableJoiner {
    /** a change of the store, heard by the table's subscription */
    heard(change: DataChange): void;
    /** the join of the columns over the store now */
    join(data: ChartData, columns: readonly ChartTableColumn[]): ChartTableJoin;
}

const BY_X: ChartTableSort = Object.freeze({ direction: "ascending" });
const BY_X_DESCENDING: ChartTableSort = Object.freeze({
    direction: "descending",
});

const sameColumn = (a: ChartTableColumn, b: ChartTableColumn) =>
    a.seriesId === b.seriesId &&
    a.field === b.field &&
    a.seriesIndex === b.seriesIndex &&
    a.byIndex === b.byIndex &&
    a.values === b.values &&
    a.alongAxisId === b.alongAxisId &&
    a.valueAxisId === b.valueAxisId;

/** The last join a table made, and what it was made of: what an append extends. */
interface LastJoin {
    readonly data: ChartData;
    readonly columns: readonly ChartTableColumn[];
    /** each column's series as it was joined: a store's series is a new object at each change */
    readonly lineages: readonly (object | undefined)[];
    readonly lengths: readonly number[];
    /** the store's revision, and the changes the table had heard of, when it joined */
    readonly revision: number;
    readonly heard: number;
    readonly join: SeriesJoin;
}

export const chartDataTable = {
    /**
     * The table's columns: the series given, in order, or the document's; each with how it is
     * joined (a bar on its categories) and the axes its keys and its values are on. With the
     * data store, the fields each series shows (`shownFieldsOf`: a range's `base`, a bubble's
     * `size`, a rank's `value`) follow it as columns of their own, on its value axis. `previous` is returned when the columns are the same (an append keeps the
     * columns, and the join they extend).
     */
    columns<T extends ChartTypes>(
        seriesIds: readonly T["seriesId"][] | undefined,
        series: readonly SeriesDescriptor<T>[] | undefined,
        axes: readonly AxisDescriptor<T>[] | undefined,
        data?: ChartData<T>,
        previous?: readonly ChartTableColumn<T>[],
    ): readonly ChartTableColumn<T>[] {
        const ids = seriesIds ?? series?.map((entry) => entry.id) ?? [];
        const columns = ids.flatMap((seriesId) => {
            const place = series?.findIndex((entry) => entry.id === seriesId);
            const descriptor =
                place === undefined || place < 0 ? undefined : series?.[place];
            // a bar on a band axis is joined on its category (its index); on a time axis, on
            // its value
            const bar =
                descriptor?.kind === "bar" &&
                barIntervalOf(
                    descriptor as SeriesDescriptor,
                    (axes ?? []) as readonly AxisDescriptor[],
                ) === undefined;
            // a horizontal bar or rule stands on its categories on y
            const horizontal =
                descriptor !== undefined &&
                seriesOrientation(
                    descriptor as SeriesDescriptor,
                    (axes ?? []) as readonly AxisDescriptor[],
                ) === "horizontal";
            const column: ChartTableColumn<T> = {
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
            // the fields the tooltip writes too (a range's `base`, a bubble's `size`, a rank's
            // `value`); other stored fields (an OHLC's, a bin's `x1`) are no column
            const fields = descriptor
                ? shownFieldsOf(
                      descriptor as SeriesDescriptor,
                      data?.get(seriesId),
                      (axes ?? []) as readonly AxisDescriptor[],
                  )
                : [];
            return fields.length > 0
                ? [column, ...fields.map((field) => ({ ...column, field }))]
                : [column];
        });
        return previous &&
            previous.length === columns.length &&
            previous.every((column, i) =>
                sameColumn(
                    column as ChartTableColumn,
                    columns[i] as ChartTableColumn,
                ),
            )
            ? previous
            : columns;
    },

    /**
     * The app's own names of a chart, for a default header: the axis ids its document gave, and,
     * for a chart made from rows (`source`), the field each series is placed along. Null for a
     * chart from a model (no document): its ids are taken as the app's.
     */
    names(
        chart: ChartDocument | undefined,
        source?: ChartSource,
    ): ChartTableNames | null {
        if (!chart) return null;
        const axes = new Set<string>();
        for (const axis of chart.axes ?? []) {
            if (axis.id !== undefined) axes.add(axis.id);
        }
        if (!source) return { fields: null, axes };
        const along = new Map<string, string>();
        source.document.series.forEach((entry, index) => {
            const spec = source.spec.series[index];
            if (entry.id === undefined || !spec) return;
            along.set(
                entry.id,
                entry.orientation === "horizontal" ? spec.y : spec.x,
            );
        });
        return { fields: along, axes };
    },

    /**
     * The default name of the x column: the field of a chart made from rows, else the axis id the
     * app gave (every id beside a chart or for a chart from a model); undefined for an axis the
     * model named, whose header is then a nameless cell.
     */
    xName(
        columns: readonly ChartTableColumn[],
        names: ChartTableNames | null,
    ): string | undefined {
        const first = columns[0];
        if (!first) return undefined;
        const field = names?.fields?.get(first.seriesId);
        if (field !== undefined) return field;
        const axisId = first.alongAxisId;
        return axisId !== undefined && (!names || names.axes.has(axisId))
            ? axisId
            : undefined;
    },

    /**
     * The sort the rows follow, and the column it reads (-1: the x column). Until one is asked
     * for, the rows follow the axis the first series is laid along: ascending, or descending on a
     * reversed axis. A sort by a series (or a field) that is no column is by x, in its direction.
     */
    sort<T extends ChartTypes>(
        asked: ChartTableSort<T> | undefined,
        columns: readonly ChartTableColumn<T>[],
        axes: readonly AxisDescriptor<T>[] | undefined,
    ): { readonly sort: ChartTableSort<T>; readonly column: number } {
        const alongAxisId = columns[0]?.alongAxisId;
        const reversed =
            axes?.find((axis) => axis.id === alongAxisId)?.reversed === true;
        const wanted =
            asked ?? ((reversed ? BY_X_DESCENDING : BY_X) as ChartTableSort<T>);
        const column =
            wanted.seriesId === undefined
                ? -1
                : columns.findIndex(
                      (entry) =>
                          entry.seriesId === wanted.seriesId &&
                          entry.field === wanted.field,
                  );
        return {
            sort:
                wanted.seriesId !== undefined && column < 0
                    ? { direction: wanted.direction }
                    : wanted,
            column,
        };
    },

    /**
     * What a sort button asks for: its column (`seriesId` and `field`) ascending, descending when
     * it is already.
     */
    nextSort<T extends ChartTypes>(
        sort: ChartTableSort<T>,
        seriesId: T["seriesId"] | undefined,
        field?: string,
    ): ChartTableSort<T> {
        const sorted =
            sort.seriesId === seriesId && sort.field === field
                ? sort.direction
                : undefined;
        return {
            ...(seriesId !== undefined ? { seriesId } : {}),
            ...(seriesId !== undefined && field !== undefined ? { field } : {}),
            direction: sorted === "ascending" ? "descending" : "ascending",
        };
    },

    /**
     * What the header of a column (`seriesId`, and `field` for a field's column; undefined: the x
     * column) shows.
     */
    header<T extends ChartTypes>(
        columns: readonly ChartTableColumn<T>[],
        sort: ChartTableSort<T>,
        seriesId: T["seriesId"] | undefined,
        field?: string,
    ): ChartTableHeader<T> {
        const column = columns.find(
            (entry) => entry.seriesId === seriesId && entry.field === field,
        );
        return {
            seriesIndex: column?.seriesIndex,
            axisId:
                seriesId === undefined
                    ? columns[0]?.alongAxisId
                    : column?.valueAxisId,
            sorted:
                sort.seriesId === seriesId && sort.field === field
                    ? sort.direction
                    : undefined,
        };
    },

    /** The rows of a join in a sort's order (`column`: of `sort`; -1 by x). */
    order(
        joined: ChartTableJoin,
        sort: ChartTableSort,
        column: number,
    ): RowOrder {
        const values = joined.values[column];
        return orderRows(
            joined.join,
            sort.direction,
            values
                ? { column: joined.joinColumns[column] as number, values }
                : undefined,
        );
    },

    /** The row at a place of the sorted table: its key, and a cell per column. */
    row<T extends ChartTypes>(
        joined: ChartTableJoin,
        order: RowOrder,
        position: number,
        columns: readonly ChartTableColumn<T>[],
    ): ChartDataTableRow<T> {
        const { join, values, joinColumns } = joined;
        const at = order.rowAt(position);
        const cells = columns.map((source, column): ChartDataTableCell<T> => {
            const index = join.indexes[
                at * join.columnCount + (joinColumns[column] as number)
            ] as number;
            return {
                seriesId: source.seriesId,
                ...(source.field !== undefined ? { field: source.field } : {}),
                index: index < 0 ? undefined : index,
                value:
                    index < 0
                        ? Number.NaN
                        : ((values[column]?.[index] as number | undefined) ??
                          Number.NaN),
            };
        });
        return { row: position, key: join.keys[at] as number, cells };
    },

    /** A table's join over its store's own columns, kept across appends. */
    joiner(): ChartTableJoiner {
        // whether the data changed since the last join by more than appends at the end
        let rejoin = true;
        // the changes heard: one made before the table listened is unknown, and joins again
        let heard = 0;
        let last: LastJoin | null = null;
        return {
            heard(change) {
                heard += 1;
                if (change.kind !== "append" || change.dropped > 0) {
                    rejoin = true;
                }
            },
            join(data, columns) {
                const values: (Float64Array | undefined)[] = [];
                const lineages: (object | undefined)[] = [];
                const tableColumns: TableColumn[] = [];
                // a series is one column of the join, whatever columns of its fields follow it
                const bySeries = new Map<string, number>();
                const joinColumns = columns.map((source) => {
                    const own = data.get(source.seriesId);
                    values.push(
                        source.field !== undefined
                            ? own?.fields?.[source.field]
                            : own?.[source.values],
                    );
                    let at = bySeries.get(source.seriesId);
                    if (at === undefined) {
                        at = tableColumns.length;
                        bySeries.set(source.seriesId, at);
                        lineages.push(own?.lineage);
                        tableColumns.push(
                            own
                                ? storedColumn(
                                      own,
                                      source.byIndex,
                                      source.values === "x",
                                  )
                                : { length: 0 },
                        );
                    }
                    return at;
                });
                const before = last;
                const revision = data.revision();
                const extended =
                    !rejoin &&
                    before !== null &&
                    before.data === data &&
                    before.columns === columns &&
                    lineages.every(
                        (own, column) => own === before.lineages[column],
                    ) &&
                    revision - before.revision === heard - before.heard
                        ? appendJoin(before.join, tableColumns, before.lengths)
                        : undefined;
                const join = extended ?? joinSeries(tableColumns);
                rejoin = false;
                last = {
                    data,
                    columns,
                    lineages,
                    lengths: tableColumns.map((column) => column.length),
                    revision,
                    heard,
                    join,
                };
                return { join, values, joinColumns };
            },
        };
    },
};
