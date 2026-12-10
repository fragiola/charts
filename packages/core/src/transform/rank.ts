// A rank per index: at each index, every series' place among the series that have a value
// there. The result is a series per column for the data store: `y` the rank (1 the first), and
// the `value` field the value it was ranked by, for the tooltip and the data table. Bump charts
// draw it as lines on a reversed axis.

/** The store field a ranked series keeps its own value in. */
export const VALUE_FIELD = "value";

export interface RankOptions {
    /** rank 1 is the largest value (`"descending"`, default) or the smallest (`"ascending"`) */
    readonly order?: "descending" | "ascending";
    /**
     * equal values share the rank of the first of them: `"min"` (default) skips the ranks they
     * took (1, 2, 2, 4), `"dense"` does not (1, 2, 2, 3)
     */
    readonly ties?: "min" | "dense";
}

/** A ranked series: its rank per index, and the value it was ranked by. */
export interface RankedColumn {
    /** the rank at each index, from 1; `NaN` where the series has no value */
    readonly y: Float64Array;
    readonly fields: {
        /** the series' own value at each index (`NaN` where it has none) */
        readonly value: Float64Array;
    };
}

/**
 * Ranks `columns` (one per series, aligned by index) at each index, in the order given. A
 * value that is not a finite number (or an index past a short column's end) is a gap: no rank,
 * and the others rank without it. The result is as long as the longest column.
 */
export function rankColumns(
    columns: readonly ArrayLike<number>[],
    options: RankOptions = {},
): RankedColumn[] {
    const descending = options.order !== "ascending";
    const dense = options.ties === "dense";
    let length = 0;
    for (const column of columns) length = Math.max(length, column.length);
    const ranked = columns.map((column) => {
        const value = new Float64Array(length).fill(Number.NaN);
        for (let i = 0; i < column.length; i++) {
            const own = column[i] as number;
            if (Number.isFinite(own)) value[i] = own;
        }
        return {
            y: new Float64Array(length).fill(Number.NaN),
            fields: { value },
        };
    });
    const present: number[] = [];
    for (let i = 0; i < length; i++) {
        present.length = 0;
        ranked.forEach((series, s) => {
            if (!Number.isNaN(series.fields.value[i])) present.push(s);
        });
        const at = (s: number) =>
            (ranked[s] as RankedColumn).fields.value[i] as number;
        present.sort((a, b) => (descending ? at(b) - at(a) : at(a) - at(b)));
        let rank = 0;
        let previous = Number.NaN;
        present.forEach((s, place) => {
            const value = at(s);
            if (value !== previous) rank = dense ? rank + 1 : place + 1;
            previous = value;
            (ranked[s] as RankedColumn).y[i] = rank;
        });
    }
    return ranked;
}
