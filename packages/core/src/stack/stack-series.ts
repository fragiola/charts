// The stack transform: columns of values piled on top of each other, index by index. One
// transform for bars and areas: both read the same `[y0, y1]` per series and index. Written from
// the published behaviour of stack offsets (d3-shape's, ECharts' stack strategies, Byron and
// Wattenberg's streamgraph paper; read only, nothing copied).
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
//   every layer at zero (never `NaN` or `Infinity`);
// - `silhouette` and `wiggle` (streamgraphs) are the running sum moved by a baseline per index:
//   `silhouette` centres each index's pile on zero; `wiggle` starts centred, then moves the
//   baseline so the layers' weighted slope is the least it can be (each index's baseline step is
//   minus the slope of every layer's middle, weighted by the layer's value);
// - the order `inside-out` puts the series with the largest total in the middle of the pile and
//   the others, largest first, on the lighter side of it (below on a tie): a streamgraph's order.

/** Where a stack's layers start. */
export type StackOffset =
    | "none"
    | "expand"
    | "diverging"
    | "silhouette"
    | "wiggle";

/**
 * Which series is at the bottom of the pile: the first (`series`) or the last (`reverse`); or
 * the largest in the middle (`inside-out`).
 */
export type StackOrder = "series" | "reverse" | "inside-out";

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

const valueAt = (column: ArrayLike<number>, i: number): number => {
    const value = column[i] as number;
    return Number.isFinite(value) ? value : 0;
};

/** The series' indexes, bottom of the pile first. */
function pileOrder(
    columns: readonly ArrayLike<number>[],
    order: StackOrder,
): number[] {
    const indexes = columns.map((_, s) => s);
    if (order === "reverse") return indexes.reverse();
    if (order !== "inside-out") return indexes;
    const totals = columns.map((column) => {
        let total = 0;
        for (let i = 0; i < column.length; i++) total += valueAt(column, i);
        return total;
    });
    // largest first; a tie keeps the document's order
    const ranked = [...indexes].sort(
        (a, b) => (totals[b] as number) - (totals[a] as number) || a - b,
    );
    const below: number[] = [];
    const above: number[] = [];
    let low = 0;
    let high = 0;
    ranked.slice(1).forEach((s) => {
        if (low <= high) {
            below.push(s);
            low += totals[s] as number;
        } else {
            above.push(s);
            high += totals[s] as number;
        }
    });
    return [...below.reverse(), ...ranked.slice(0, 1), ...above];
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
    const pile = pileOrder(columns, options.order ?? "series");
    const signed = offset === "diverging" || offset === "expand";
    let length = 0;
    for (const column of columns) length = Math.max(length, column.length);
    const layers = columns.map(() => ({
        y0: new Float64Array(length).fill(Number.NaN),
        y1: new Float64Array(length).fill(Number.NaN),
    }));
    let baseline = 0;
    for (let i = 0; i < length; i++) {
        let scale = 1;
        let shift = 0;
        if (offset === "expand") {
            let total = 0;
            for (const column of columns) total += Math.abs(valueAt(column, i));
            scale = total;
        } else if (offset === "silhouette" || offset === "wiggle") {
            let total = 0;
            for (const column of columns) total += valueAt(column, i);
            if (offset === "silhouette" || i === 0) baseline = -total / 2;
            else baseline += wiggleStep(columns, pile, i, total);
            shift = baseline;
        }
        let up = 0;
        let down = 0;
        for (const s of pile) {
            const value = (columns[s] as ArrayLike<number>)[i] as number;
            if (!Number.isFinite(value)) continue;
            const below = signed && value < 0;
            const from = below ? down : up;
            const to = from + value;
            if (below) down = to;
            else up = to;
            const layer = layers[s] as { y0: Float64Array; y1: Float64Array };
            layer.y0[i] = scale > 0 ? from / scale + shift : 0;
            layer.y1[i] = scale > 0 ? to / scale + shift : 0;
        }
    }
    return layers;
}

/**
 * How far `wiggle` moves the baseline from index `i - 1` to `i`: minus the slope of each layer's
 * middle above a still baseline, weighted by the layer's value at `i` (0 when the index sums to
 * nothing). A gap is a value of 0.
 */
function wiggleStep(
    columns: readonly ArrayLike<number>[],
    pile: readonly number[],
    i: number,
    total: number,
): number {
    if (total === 0) return 0;
    let weighted = 0;
    let belowChange = 0;
    for (const s of pile) {
        const column = columns[s] as ArrayLike<number>;
        const value = valueAt(column, i);
        const change = value - valueAt(column, i - 1);
        weighted += value * (belowChange + change / 2);
        belowChange += change;
    }
    return -weighted / total;
}
