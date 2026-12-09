/**
 * The values a column takes: a `Float64Array` (kept as it is, never copied), another typed
 * array, or a plain array of numbers and `Date`s (`null` and `undefined` are gaps).
 */
export type ColumnInput = ArrayLike<number | Date | null | undefined>;

/**
 * A column as the store keeps it. A `Float64Array` is returned itself (the fast path: no copy,
 * no read); anything else is copied once: a `Date` becomes its epoch milliseconds, `null` and
 * `undefined` become `NaN` (a gap). `undefined` when the input is not an array of those.
 */
export function floatColumn(input: unknown): Float64Array | undefined {
    if (input instanceof Float64Array) return input;
    if (ArrayBuffer.isView(input)) {
        if (
            input instanceof DataView ||
            input instanceof BigInt64Array ||
            input instanceof BigUint64Array
        ) {
            return undefined;
        }
        return Float64Array.from(input as unknown as ArrayLike<number>);
    }
    if (!Array.isArray(input)) return undefined;
    const column = new Float64Array(input.length);
    for (let i = 0; i < input.length; i++) {
        const value: unknown = input[i];
        if (typeof value === "number") column[i] = value;
        else if (value === null || value === undefined) column[i] = Number.NaN;
        else if (value instanceof Date) column[i] = value.getTime();
        else return undefined;
    }
    return column;
}
