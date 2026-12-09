// Several series as the rows of one table, joined on their keys (their x values): one row per
// key, and one more per extra point a series has at that key. The join holds point indexes, not
// values: a cell is read from the series' own typed columns, so nothing is copied per render and
// the join is made once per data change (two passes over the columns, a merge of sorted runs).

/** One series as a column of the join. */
export interface TableColumn {
    /** the values the rows are joined on, one per point; absent: a point's index is its key */
    readonly keys?: Float64Array;
    /** the number of points */
    readonly length: number;
    /**
     * the point at a rank in ascending key order, for a column whose keys are not ascending (a
     * scatter: `seriesOrder(stored).indexAt`); absent: the points are in key order
     */
    readonly indexAt?: (rank: number) => number;
}

/** The rows of several columns joined on their keys, in ascending key order. */
export interface SeriesJoin {
    readonly columnCount: number;
    readonly rowCount: number;
    /** each row's key */
    readonly keys: Float64Array;
    /**
     * each row's point per column: `indexes[row * columnCount + column]` is the index of that
     * column's point on the row, `-1` where it has none
     */
    readonly indexes: Int32Array;
}

/** A column's key at a rank; a key that is not a number sorts last, with the infinite ones. */
function keyAt(column: TableColumn, rank: number): number {
    const index = column.indexAt ? column.indexAt(rank) : rank;
    if (!column.keys) return index;
    const key = column.keys[index] as number;
    return Number.isNaN(key) ? Number.POSITIVE_INFINITY : key;
}

/** Walks the columns' merged keys, calling `row` once per row of the join. */
function merge(
    columns: readonly TableColumn[],
    row: (
        key: number,
        cursors: Int32Array,
        runs: Int32Array,
        at: number,
    ) => void,
): void {
    const count = columns.length;
    const cursors = new Int32Array(count);
    const runs = new Int32Array(count);
    for (;;) {
        let key = 0;
        let found = false;
        for (let c = 0; c < count; c++) {
            const column = columns[c] as TableColumn;
            const cursor = cursors[c] as number;
            if (cursor >= column.length) continue;
            const own = keyAt(column, cursor);
            if (!found || own < key) key = own;
            found = true;
        }
        if (!found) return;
        // how many points each column has at this key: the longest run is the rows it takes
        let rows = 0;
        for (let c = 0; c < count; c++) {
            const column = columns[c] as TableColumn;
            let end = cursors[c] as number;
            while (end < column.length && keyAt(column, end) === key) end++;
            const run = end - (cursors[c] as number);
            runs[c] = run;
            if (run > rows) rows = run;
        }
        for (let at = 0; at < rows; at++) row(key, cursors, runs, at);
        for (let c = 0; c < count; c++) {
            cursors[c] = (cursors[c] as number) + (runs[c] as number);
        }
    }
}

/**
 * Joins columns on their keys: a row per distinct key, in ascending order, holding each column's
 * point at that key (`-1` for a column with none). A column with several points at one key
 * gives a row per point, in its own order; the other columns fill those rows with their own
 * points at that key while they have any. Reads every key twice and copies no value.
 */
export function joinSeries(columns: readonly TableColumn[]): SeriesJoin {
    const columnCount = columns.length;
    let rowCount = 0;
    merge(columns, () => {
        rowCount++;
    });
    const keys = new Float64Array(rowCount);
    const indexes = new Int32Array(rowCount * columnCount);
    let row = 0;
    merge(columns, (key, cursors, runs, at) => {
        // a key that is not a number was sorted as infinite: the row keeps the key itself (its
        // first point's), so a point with no x is not shown at infinity
        let own = key;
        let read = key !== Number.POSITIVE_INFINITY;
        const base = row * columnCount;
        for (let c = 0; c < columnCount; c++) {
            if (at >= (runs[c] as number)) {
                indexes[base + c] = -1;
                continue;
            }
            const rank = (cursors[c] as number) + at;
            const column = columns[c] as TableColumn;
            const index = column.indexAt ? column.indexAt(rank) : rank;
            indexes[base + c] = index;
            if (!read && column.keys) {
                own = column.keys[index] as number;
                read = true;
            }
        }
        keys[row] = own;
        row++;
    });
    return Object.freeze({ columnCount, rowCount, keys, indexes });
}

/**
 * Extends a join with the points appended to its columns since it was made (`from`: each
 * column's length then), at a cost in proportion to what was appended: the join's arrays keep
 * spare room (doubled when it runs out), so an append writes only its own rows. Undefined when
 * the new points do not simply follow: a column joined through an order (`indexAt`) or by index,
 * a column shorter than before, a new key not past the join's last one, or a join whose last key
 * is not finite (the points with no x stay last). Then the caller joins again. The given join
 * stays valid; extend it once (a second extension of it writes into the same spare room).
 */
export function appendJoin(
    join: SeriesJoin,
    columns: readonly TableColumn[],
    from: readonly number[],
): SeriesJoin | undefined {
    const { columnCount, rowCount } = join;
    if (columns.length !== columnCount || from.length !== columnCount) {
        return undefined;
    }
    const last =
        rowCount > 0
            ? (join.keys[rowCount - 1] as number)
            : Number.NEGATIVE_INFINITY;
    if (rowCount > 0 && !Number.isFinite(last)) return undefined;
    const tails: TableColumn[] = [];
    for (let c = 0; c < columnCount; c++) {
        const column = columns[c] as TableColumn;
        const start = from[c] as number;
        if (column.indexAt || !column.keys || start > column.length) {
            return undefined;
        }
        if (start < column.length && keyAt(column, start) <= last) {
            return undefined;
        }
        tails.push({
            keys: column.keys.subarray(start, column.length),
            length: column.length - start,
        });
    }
    const tail = joinSeries(tails);
    if (tail.rowCount === 0) return join;
    const count = rowCount + tail.rowCount;
    // the room the join's arrays have past their rows, as made by an earlier extension
    let keys = new Float64Array(join.keys.buffer, join.keys.byteOffset);
    let indexes = new Int32Array(join.indexes.buffer, join.indexes.byteOffset);
    if (keys.length < count || indexes.length < count * columnCount) {
        const room = Math.max(count, rowCount * 2);
        keys = new Float64Array(room);
        keys.set(join.keys);
        indexes = new Int32Array(room * columnCount);
        indexes.set(join.indexes);
    }
    keys.set(tail.keys, rowCount);
    const base = rowCount * columnCount;
    for (let i = 0; i < tail.indexes.length; i++) {
        const index = tail.indexes[i] as number;
        indexes[base + i] =
            index < 0 ? -1 : index + (from[i % columnCount] as number);
    }
    return Object.freeze({
        columnCount,
        rowCount: count,
        keys: keys.subarray(0, count),
        indexes: indexes.subarray(0, count * columnCount),
    });
}
