import { describe, expect, it } from "vitest";
import { stackSeries } from "../../src/stack/stack-series.ts";

const layers = (
    columns: readonly number[][],
    options?: Parameters<typeof stackSeries>[1],
) =>
    stackSeries(columns, options).map(({ y0, y1 }) =>
        [...y0].map((from, i) => [from, y1[i]]),
    );

describe("stackSeries", () => {
    it("piles the series in order, index by index", () => {
        expect(
            layers([
                [1, 2],
                [3, 4],
                [5, 6],
            ]),
        ).toEqual([
            [
                [0, 1],
                [0, 2],
            ],
            [
                [1, 4],
                [2, 6],
            ],
            [
                [4, 9],
                [6, 12],
            ],
        ]);
    });

    it("diverging (the default): negatives pile down from zero, positives up", () => {
        expect(layers([[5], [-2], [3], [-4]])).toEqual([
            [[0, 5]],
            [[0, -2]],
            [[5, 8]],
            [[-2, -6]],
        ]);
        // without a negative value it is the plain pile
        expect(layers([[1], [2]], { offset: "diverging" })).toEqual(
            layers([[1], [2]], { offset: "none" }),
        );
    });

    it("none: the running sum, a negative value lowers the pile", () => {
        expect(layers([[5], [-2], [3]], { offset: "none" })).toEqual([
            [[0, 5]],
            [[5, 3]],
            [[3, 6]],
        ]);
    });

    it("expand: each index divided by its total, 0 to 1", () => {
        expect(
            layers(
                [
                    [1, 10],
                    [3, 30],
                ],
                { offset: "expand" },
            ),
        ).toEqual([
            [
                [0, 0.25],
                [0, 0.25],
            ],
            [
                [0.25, 1],
                [0.25, 1],
            ],
        ]);
    });

    it("expand with negatives: shares of the absolute total around zero", () => {
        expect(layers([[6], [-2]], { offset: "expand" })).toEqual([
            [[0, 0.75]],
            [[0, -0.25]],
        ]);
    });

    it("expand with a zero total keeps every layer at zero, never NaN", () => {
        const result = layers(
            [
                [0, 2],
                [0, 2],
            ],
            { offset: "expand" },
        );
        expect(result).toEqual([
            [
                [0, 0],
                [0, 0.5],
            ],
            [
                [0, 0],
                [0.5, 1],
            ],
        ]);
    });

    it("a missing value is a gap of its series and adds nothing to the pile", () => {
        const [a, b, c] = stackSeries([
            [1, Number.NaN, 1],
            [2, 2, Number.POSITIVE_INFINITY],
            [3, 3, 3],
        ]);
        expect([...(a?.y1 ?? [])]).toEqual([1, Number.NaN, 1]);
        expect([...(a?.y0 ?? [])]).toEqual([0, Number.NaN, 0]);
        expect([...(b?.y0 ?? [])]).toEqual([1, 0, Number.NaN]);
        expect([...(b?.y1 ?? [])]).toEqual([3, 2, Number.NaN]);
        // the third series sits on what is below it
        expect([...(c?.y0 ?? [])]).toEqual([3, 2, 1]);
        expect([...(c?.y1 ?? [])]).toEqual([6, 5, 4]);
    });

    it("a gap is left out of an expanded index's total", () => {
        expect(layers([[Number.NaN], [1], [3]], { offset: "expand" })).toEqual([
            [[Number.NaN, Number.NaN]],
            [[0, 0.25]],
            [[0.25, 1]],
        ]);
    });

    it("reverse: the last series is at the bottom, the result still in series order", () => {
        expect(layers([[1], [2], [3]], { order: "reverse" })).toEqual([
            [[5, 6]],
            [[3, 5]],
            [[0, 3]],
        ]);
    });

    it("columns of different lengths: the short one is a gap past its end", () => {
        const [a, b] = stackSeries([[1], [2, 2]]);
        expect(a?.y1).toHaveLength(2);
        expect(a?.y1[1]).toBeNaN();
        expect([...(b?.y1 ?? [])]).toEqual([3, 2]);
    });

    it("no series, or empty ones: nothing", () => {
        expect(stackSeries([])).toEqual([]);
        expect(stackSeries([[], []]).map(({ y1 }) => y1.length)).toEqual([
            0, 0,
        ]);
    });

    it("zero stays zero, never -0", () => {
        const [a, b] = stackSeries([[0], [-0]], { offset: "expand" });
        expect(Object.is(a?.y1[0], 0)).toBe(true);
        expect(Object.is(b?.y1[0], 0)).toBe(true);
        const [c] = stackSeries([[-0]]);
        expect(Object.is(c?.y1[0], 0)).toBe(true);
    });
});
