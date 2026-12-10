import { describe, expect, it } from "vitest";
import { rankColumns } from "../../src/transform/rank.ts";

const ranks = (
    columns: readonly number[][],
    options?: Parameters<typeof rankColumns>[1],
) => rankColumns(columns, options).map(({ y }) => [...y]);

describe("rankColumns", () => {
    it("ranks the series at each index, the largest first", () => {
        expect(
            ranks([
                [10, 1],
                [30, 3],
                [20, 2],
            ]),
        ).toEqual([
            [3, 3],
            [1, 1],
            [2, 2],
        ]);
    });

    it("ascending: the smallest first", () => {
        expect(ranks([[10], [30], [20]], { order: "ascending" })).toEqual([
            [1],
            [3],
            [2],
        ]);
    });

    it("ties share the first rank: min skips the ranks they took, dense does not", () => {
        const columns = [[9], [7], [9], [5]];
        expect(ranks(columns)).toEqual([[1], [3], [1], [4]]);
        expect(ranks(columns, { ties: "min" })).toEqual([[1], [3], [1], [4]]);
        expect(ranks(columns, { ties: "dense" })).toEqual([[1], [2], [1], [3]]);
    });

    it("a value that is no number has no rank, and the others rank without it", () => {
        expect(
            ranks([[Number.NaN, 4], [3, Number.POSITIVE_INFINITY], [5]]),
        ).toEqual([
            [Number.NaN, 1],
            [2, Number.NaN],
            [1, Number.NaN],
        ]);
    });

    it("keeps the value each series was ranked by in fields.value", () => {
        const [first, second] = rankColumns([
            [10, Number.NaN],
            [20, 5],
        ]);
        expect([...(first?.fields.value ?? [])]).toEqual([10, Number.NaN]);
        expect([...(second?.fields.value ?? [])]).toEqual([20, 5]);
    });

    it("no columns: none; empty columns: empty ranks", () => {
        expect(rankColumns([])).toEqual([]);
        expect(ranks([[], []])).toEqual([[], []]);
    });
});
