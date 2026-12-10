import { describe, expect, it } from "vitest";
import {
    type StackedColumn,
    stackSeries,
} from "../../src/stack/stack-series.ts";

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
    // streamgraphs
    const STREAM = [
        [1, 1, 1, 1, 1],
        [2, 6, 2, 8, 3],
        [1, 1, 1, 1, 1],
        [3, 2, 4, 2, 3],
    ];

    /** The weighted slope change of every layer's middle, summed over the indexes. */
    function wiggleOf(
        columns: readonly number[][],
        offset: "silhouette" | "wiggle",
    ) {
        const result = stackSeries(columns, { offset });
        let total = 0;
        result.forEach(({ y0, y1 }, s) => {
            for (let i = 1; i < y0.length; i++) {
                const middle = (k: number) =>
                    ((y0[k] as number) + (y1[k] as number)) / 2;
                const weight = (columns[s] as number[])[i] as number;
                total += weight * Math.abs(middle(i) - middle(i - 1));
            }
        });
        return total;
    }

    it("silhouette: each index centred on zero, the layers symmetric about it", () => {
        const result = stackSeries(STREAM, { offset: "silhouette" });
        const first = result[0] as StackedColumn;
        const last = result[result.length - 1] as StackedColumn;
        for (let i = 0; i < 5; i++) {
            expect(
                (first.y0[i] as number) + (last.y1[i] as number),
            ).toBeCloseTo(0);
        }
        expect(layers([[2], [4]], { offset: "silhouette" })).toEqual([
            [[-3, -1]],
            [[-1, 3]],
        ]);
        // each layer as thick as its value
        result.forEach(({ y0, y1 }, s) => {
            for (let i = 0; i < 5; i++) {
                expect((y1[i] as number) - (y0[i] as number)).toBeCloseTo(
                    (STREAM[s] as number[])[i] as number,
                );
            }
        });
    });

    it("wiggle: starts centred, then moves the baseline for less slope than silhouette", () => {
        const result = stackSeries(STREAM, { offset: "wiggle" });
        const first = result[0] as StackedColumn;
        const last = result[result.length - 1] as StackedColumn;
        expect((first.y0[0] as number) + (last.y1[0] as number)).toBeCloseTo(0);
        expect(wiggleOf(STREAM, "wiggle")).toBeLessThan(
            wiggleOf(STREAM, "silhouette"),
        );
        result.forEach(({ y0, y1 }, s) => {
            for (let i = 0; i < 5; i++) {
                expect((y1[i] as number) - (y0[i] as number)).toBeCloseTo(
                    (STREAM[s] as number[])[i] as number,
                );
            }
        });
        // a still stream keeps a still baseline
        expect(
            layers(
                [
                    [1, 1],
                    [2, 2],
                ],
                { offset: "wiggle" },
            ),
        ).toEqual([
            [
                [-1.5, -0.5],
                [-1.5, -0.5],
            ],
            [
                [-0.5, 1.5],
                [-0.5, 1.5],
            ],
        ]);
    });

    it("silhouette and wiggle: a gap adds nothing to the pile, as in diverging", () => {
        for (const offset of ["silhouette", "wiggle"] as const) {
            const [a, b, c] = stackSeries(
                [
                    [1, Number.NaN],
                    [2, 2],
                    [3, 3],
                ],
                { offset },
            );
            expect(a?.y0[1]).toBeNaN();
            expect(a?.y1[1]).toBeNaN();
            // the series above sit on the ones below
            expect(b?.y1[1]).toBe(c?.y0[1]);
            expect((c?.y1[1] as number) - (b?.y0[1] as number)).toBe(5);
        }
        const [, centred] = stackSeries([[Number.NaN], [4]], {
            offset: "silhouette",
        });
        expect([centred?.y0[0], centred?.y1[0]]).toEqual([-2, 2]);
    });

    it("inside-out: the largest series in the middle, the next ones on the lighter side", () => {
        // totals 1, 10, 4, 6, 2
        const result = stackSeries([[1], [10], [4], [6], [2]], {
            order: "inside-out",
        });
        const bottomUp = result
            .map(({ y0 }, s) => ({ s, y0: y0[0] as number }))
            .sort((a, b) => a.y0 - b.y0)
            .map(({ s }) => s);
        // 6 below 10, 4 above, 2 above (4 < 6), 1 below (6 = 4 + 2: below on a tie)
        expect(bottomUp).toEqual([0, 3, 1, 2, 4]);
        expect(bottomUp[2]).toBe(1);
    });
});
