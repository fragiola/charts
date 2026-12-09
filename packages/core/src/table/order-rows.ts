// The order a joined table's rows are shown in: by key (the join's own order, or its reverse), or
// by one column's values. A permutation of row numbers, made once per sort.
import type { SeriesJoin } from "./join-series.ts";

export type SortDirection = "ascending" | "descending";

/** The rows of a join in a sort's order. */
export interface RowOrder {
    readonly rowCount: number;
    /** the join's row at a place of the table */
    rowAt(position: number): number;
}

/** What orders the rows instead of their keys: one column's values, read by point index. */
export interface RowOrderBy {
    /** the column of the join */
    readonly column: number;
    /** that column's values, one per point (a series' `y`) */
    readonly values: Float64Array;
}

/**
 * Orders a join's rows: by key when `by` is absent (ascending is the join's own order: no work,
 * descending its reverse, with the rows that have no key still last), else by the column's values. Rows where the column has no point, or
 * a value that is not a number, come last in both directions; equal values keep their key
 * order.
 */
export function orderRows(
    join: SeriesJoin,
    direction: SortDirection,
    by?: RowOrderBy,
): RowOrder {
    const { rowCount, columnCount, indexes } = join;
    if (!by) {
        if (direction === "ascending") {
            return { rowCount, rowAt: (position) => position };
        }
        // descending is the reverse, but for the rows with no key (a point with no x): the join
        // puts them last, among the infinite keys, and they stay last
        const { keys } = join;
        let gaps = 0;
        for (let row = 0; row < rowCount; row++) {
            if (Number.isNaN(keys[row] as number)) gaps++;
        }
        const last = rowCount - 1;
        if (gaps === 0)
            return { rowCount, rowAt: (position) => last - position };
        const rows = new Uint32Array(rowCount);
        let keyed = 0;
        let gap = rowCount - gaps;
        for (let row = last; row >= 0; row--) {
            if (!Number.isNaN(keys[row] as number)) rows[keyed++] = row;
        }
        for (let row = 0; row < rowCount; row++) {
            if (Number.isNaN(keys[row] as number)) rows[gap++] = row;
        }
        return { rowCount, rowAt: (position) => rows[position] as number };
    }
    const { column, values } = by;
    // each row's value once, so the comparisons read one array
    const sorted = new Float64Array(rowCount);
    for (let row = 0; row < rowCount; row++) {
        const index = indexes[row * columnCount + column] as number;
        sorted[row] = index < 0 ? Number.NaN : (values[index] as number);
    }
    const sign = direction === "ascending" ? 1 : -1;
    const rows = new Uint32Array(rowCount);
    for (let row = 0; row < rowCount; row++) rows[row] = row;
    rows.sort((a, b) => {
        const left = sorted[a] as number;
        const right = sorted[b] as number;
        const leftGap = Number.isNaN(left);
        const rightGap = Number.isNaN(right);
        if (leftGap || rightGap) {
            return leftGap === rightGap ? a - b : leftGap ? 1 : -1;
        }
        return left === right ? a - b : left < right ? -sign : sign;
    });
    return { rowCount, rowAt: (position) => rows[position] as number };
}
