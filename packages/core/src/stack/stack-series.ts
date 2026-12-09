// The stack transform: columns of values piled on top of each other, index by index. One
// transform for bars and areas: both read the same `[y0, y1]` per series and index. Written from
// the behaviour of d3-shape's stack offsets and ECharts' stack strategies (read only, nothing
// copied).
//
// The rules, decided here and tested:
// - a missing value (`NaN`, `±Infinity`, or an index past a short column's end) is a gap of its
//   own series (`y0` and `y1` are `NaN`) and adds nothing to the pile: the series above sit on
//   the ones below it;
// - `diverging` piles positive values up from zero and negative ones down from it, so a stack
//   without negative values is the plain pile;
// - `none` is the plain running sum: a negative value lowers the pile;
// - `expand` is `diverging` divided by the index's total of absolute values: positives end at
//   their share, negatives at minus theirs, together 1 wide; an index whose total is zero keeps
//   every layer at zero (never `NaN` or `Infinity`).

/** Where a stack's layers start. */
export type StackOffset = "none" | "expand" | "diverging";

/** Which series is at the bottom of the pile: the first (`series`) or the last (`reverse`). */
export type StackOrder = "series" | "reverse";

/** A series' place in its stack: where its layer starts and ends, per index. */
export interface StackedColumn {
    readonly y0: Float64Array;
    readonly y1: Float64Array;
}

export interface StackOptions {
    /** default `"diverging"` */
    readonly offset?: StackOffset;
    /** default `"series"` */
    readonly order?: StackOrder;
}

/**
 * Stacks `columns` (one per series, aligned by index) and returns each one's layer, in the
 * order given. The result is as long as the longest column.
 */
export function stackSeries(
    columns: readonly ArrayLike<number>[],
    options: StackOptions = {},
): StackedColumn[] {
    const offset = options.offset ?? "diverging";
    const reverse = options.order === "reverse";
    const count = columns.length;
    let length = 0;
    for (const column of columns) length = Math.max(length, column.length);
    const layers = columns.map(() => ({
        y0: new Float64Array(length).fill(Number.NaN),
        y1: new Float64Array(length).fill(Number.NaN),
    }));
    for (let i = 0; i < length; i++) {
        let total = 1;
        if (offset === "expand") {
            total = 0;
            for (const column of columns) {
                const value = column[i] as number;
                if (Number.isFinite(value)) total += Math.abs(value);
            }
        }
        let up = 0;
        let down = 0;
        for (let k = 0; k < count; k++) {
            const s = reverse ? count - 1 - k : k;
            const value = (columns[s] as ArrayLike<number>)[i] as number;
            if (!Number.isFinite(value)) continue;
            const below = offset !== "none" && value < 0;
            const from = below ? down : up;
            const to = from + value;
            if (below) down = to;
            else up = to;
            const layer = layers[s] as { y0: Float64Array; y1: Float64Array };
            layer.y0[i] = total > 0 ? from / total : 0;
            layer.y1[i] = total > 0 ? to / total : 0;
        }
    }
    return layers;
}
