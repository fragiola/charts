import { describe, expect, it } from "vitest";
import { joinSeries } from "../../src/table/join-series.ts";
import { orderRows, type RowOrder } from "../../src/table/order-rows.ts";

const f = (...values: number[]) => Float64Array.from(values);
const order = (rows: RowOrder) =>
    Array.from({ length: rows.rowCount }, (_, position) =>
        rows.rowAt(position),
    );

const first = { keys: f(1, 2, 3, 4), length: 4 };
const second = { keys: f(2, 3, 4, 5), length: 4 };
const join = joinSeries([first, second]);
// rows: x=1 (a0), x=2 (a1, b0), x=3 (a2, b1), x=4 (a3, b2), x=5 (b3)
const a = f(30, 10, Number.NaN, 10);
const b = f(7, 9, 8, 6);

describe("orderRows", () => {
    it("is the join's own order by key, and its reverse, with no permutation", () => {
        expect(order(orderRows(join, "ascending"))).toEqual([0, 1, 2, 3, 4]);
        expect(order(orderRows(join, "descending"))).toEqual([4, 3, 2, 1, 0]);
    });

    it("sorts by a column's values; equal values keep their key order", () => {
        expect(
            order(orderRows(join, "ascending", { column: 0, values: a })),
        ).toEqual([1, 3, 0, 2, 4]);
        expect(
            order(orderRows(join, "ascending", { column: 1, values: b })),
        ).toEqual([4, 1, 3, 2, 0]);
    });

    it("keeps rows with no point or no value last in both directions", () => {
        // row 2 is a gap of the column, row 4 has no point of it
        expect(
            order(orderRows(join, "descending", { column: 0, values: a })),
        ).toEqual([0, 1, 3, 2, 4]);
        expect(
            order(orderRows(join, "descending", { column: 1, values: b })),
        ).toEqual([2, 3, 1, 4, 0]);
    });

    it("keeps rows with no x last when sorted by x descending", () => {
        // a scatter's points with no x are joined last, keeping their NaN key
        const scatter = {
            keys: f(3, Number.NaN, 1, Number.POSITIVE_INFINITY, Number.NaN),
            length: 5,
            indexAt: (rank: number) => [2, 0, 1, 3, 4][rank] as number,
        };
        const joined = joinSeries([scatter]);
        expect(Array.from(joined.keys)).toEqual([
            1,
            3,
            Number.NaN,
            Number.POSITIVE_INFINITY,
            Number.NaN,
        ]);
        const keysOf = (rows: RowOrder) =>
            order(rows).map((row) => joined.keys[row]);
        expect(keysOf(orderRows(joined, "descending"))).toEqual([
            Number.POSITIVE_INFINITY,
            3,
            1,
            Number.NaN,
            Number.NaN,
        ]);
        expect(keysOf(orderRows(joined, "ascending"))).toEqual(
            Array.from(joined.keys),
        );
    });
});
