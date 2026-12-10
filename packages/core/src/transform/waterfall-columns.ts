// A waterfall: each step's value as a floating bar from the running sum before it to the sum
// after it, and total columns from zero to the sum so far. The result is a bar series' values
// for the data store (`y` and `fields.base`: the store convention of a floating bar), with each
// step's own value and the running sum beside them.

export interface WaterfallOptions {
    /**
     * the indexes of the total columns: a bar from zero to the running sum so far (its own value
     * is not read, and it does not change the sum)
     */
    readonly totals?: readonly number[];
}

export interface WaterfallColumns {
    /** where each bar ends: the running sum after its step (a total: the sum so far) */
    readonly y: Float64Array;
    readonly fields: {
        /** where each bar starts: the running sum before its step (a total: 0) */
        readonly base: Float64Array;
        /** each bar's own value, `y - base`: the step (a total: the sum so far) */
        readonly delta: Float64Array;
        /** the running sum after each step */
        readonly total: Float64Array;
    };
}

/**
 * The floating bars of a waterfall from its steps, in order. A step that is not a finite number
 * is a gap (every column `NaN`; the sum goes on unchanged). A bar whose step is negative ends
 * below its base (`y < base`: `data-decreasing` on `Chart.Bar`).
 */
export function waterfallColumns(
    values: ArrayLike<number>,
    options: WaterfallOptions = {},
): WaterfallColumns {
    const n = values.length;
    const y = new Float64Array(n);
    const base = new Float64Array(n);
    const delta = new Float64Array(n);
    const total = new Float64Array(n);
    const totals = new Set(options.totals ?? []);
    let sum = 0;
    for (let i = 0; i < n; i++) {
        const value = values[i] as number;
        if (totals.has(i)) {
            base[i] = 0;
            y[i] = sum;
            delta[i] = sum;
            total[i] = sum;
            continue;
        }
        if (!Number.isFinite(value)) {
            base[i] = Number.NaN;
            y[i] = Number.NaN;
            delta[i] = Number.NaN;
            total[i] = Number.NaN;
            continue;
        }
        base[i] = sum;
        sum += value;
        y[i] = sum;
        delta[i] = value;
        total[i] = sum;
    }
    return { y, fields: { base, delta, total } };
}
