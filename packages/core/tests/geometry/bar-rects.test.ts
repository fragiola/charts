import { describe, expect, it } from "vitest";
import { barRects } from "../../src/geometry/bar-rects.ts";
import { createBandScale } from "../../src/scale/create-band-scale.ts";
import { createLinearScale } from "../../src/scale/create-linear-scale.ts";
import { createLogScale } from "../../src/scale/create-log-scale.ts";

const band = createBandScale({ domain: ["a", "b"], range: [0, 200] });
const value = createLinearScale({ domain: [-10, 30], range: [400, 0] });
const box = (rect: { x: number; y: number; width: number; height: number }) => [
    rect.x,
    rect.y,
    rect.width,
    rect.height,
];

describe("barRects: horizontal bars", () => {
    // the same scales with the axes swapped: the band down the page, the values across it
    const across = createLinearScale({ domain: [-10, 30], range: [0, 400] });
    const series = [
        { seriesId: "s1", values: [10, 20] },
        { seriesId: "s2", values: [5, -10] },
    ];

    it("swaps the axes: the band along y, the value along x", () => {
        const rects = barRects({
            band,
            value: across,
            series,
            mode: "grouped",
            orientation: "horizontal",
        });
        expect(rects.map(box)).toEqual([
            [100, 0, 100, 50],
            [100, 50, 50, 50],
            [100, 100, 200, 50],
            [0, 150, 100, 50],
        ]);
        // the anchor is the middle of the bar's end, where its value is
        expect(rects.map((rect) => [rect.anchorX, rect.anchorY])).toEqual([
            [200, 25],
            [150, 75],
            [300, 125],
            [0, 175],
        ]);
    });

    it("is the vertical layout with x and y exchanged", () => {
        const vertical = barRects({
            band,
            value: across,
            series,
            mode: "stacked",
        });
        const horizontal = barRects({
            band,
            value: across,
            series,
            mode: "stacked",
            orientation: "horizontal",
        });
        expect(
            horizontal.map((rect) => [rect.y, rect.x, rect.height, rect.width]),
        ).toEqual(vertical.map(box));
    });
});

describe("barRects: negative values", () => {
    it("a grouped negative bar hangs from zero; its anchor is its lower end", () => {
        const [rect] = barRects({
            band,
            value,
            series: [{ seriesId: "s", values: [-10] }],
            mode: "grouped",
        });
        expect(rect && box(rect)).toEqual([0, 300, 100, 100]);
        expect(rect?.anchorY).toBe(400);
        expect(rect?.value).toBe(-10);
    });

    it("a zero bar has no height and stays at zero", () => {
        const [rect] = barRects({
            band,
            value,
            series: [{ seriesId: "s", values: [0] }],
            mode: "grouped",
        });
        expect(rect && box(rect)).toEqual([0, 300, 100, 0]);
    });

    it("the none offset is the running sum: a negative bar comes back down from the pile", () => {
        const rects = barRects({
            band,
            value,
            series: [
                { seriesId: "a", values: [20] },
                { seriesId: "b", values: [-5] },
            ],
            mode: "stacked",
            offset: "none",
        });
        // a: 0 → 20; b: 20 → 15
        expect(rects.map((rect) => [rect.y, rect.height])).toEqual([
            [100, 200],
            [100, 50],
        ]);
    });
});

describe("barRects: 100 % bars", () => {
    const share = createLinearScale({ domain: [0, 1], range: [100, 0] });

    it("each band's pile fills the axis", () => {
        const rects = barRects({
            band,
            value: share,
            series: [
                { seriesId: "a", values: [1, 30] },
                { seriesId: "b", values: [3, 10] },
            ],
            mode: "stacked",
            offset: "expand",
        });
        expect(rects.map((rect) => [rect.index, rect.y, rect.height])).toEqual([
            [0, 75, 25],
            [0, 0, 75],
            [1, 25, 75],
            [1, 0, 25],
        ]);
        // the bar keeps its own value, not its share
        expect(rects[0]?.value).toBe(1);
    });

    it("a band whose total is zero draws bars with no height, never NaN", () => {
        const rects = barRects({
            band,
            value: share,
            series: [
                { seriesId: "a", values: [0, 1] },
                { seriesId: "b", values: [0, 1] },
            ],
            mode: "stacked",
            offset: "expand",
        });
        const empty = rects.filter((rect) => rect.index === 0);
        expect(empty.map((rect) => [rect.y, rect.height])).toEqual([
            [100, 0],
            [100, 0],
        ]);
    });
});

describe("barRects: slots", () => {
    const series = [
        { seriesId: "a", values: [1], stack: "left" },
        { seriesId: "b", values: [2], stack: "right" },
        { seriesId: "c", values: [3], stack: "left" },
        { seriesId: "d", values: [4] },
    ];

    it("a slot per named stack and per series outside one, in order of appearance", () => {
        const rects = barRects({ band, value, series, mode: "grouped" });
        // three slots in a band of 100
        expect(rects.map((rect) => Math.round(rect.x))).toEqual([0, 33, 0, 67]);
        expect(
            rects.every((rect) => Math.abs(rect.width - 100 / 3) < 1e-9),
        ).toBe(true);
        // c sits on a
        expect(rects[2]?.y).toBeCloseTo(value.map(4));
        expect((rects[2]?.y ?? 0) + (rects[2]?.height ?? 0)).toBeCloseTo(
            value.map(1),
        );
    });

    it("stacked mode piles the series that name no stack together, beside the named ones", () => {
        const rects = barRects({
            band,
            value,
            series: [...series, { seriesId: "e", values: [5] }],
            mode: "stacked",
        });
        const d = rects.find((rect) => rect.seriesId === "d");
        const e = rects.find((rect) => rect.seriesId === "e");
        expect(e?.x).toBe(d?.x);
        expect(e?.y).toBeCloseTo(value.map(9));
    });

    it("the group padding leaves a share of each slot empty, the bar centred in it", () => {
        const rects = barRects({
            band,
            value,
            series: [
                { seriesId: "a", values: [1] },
                { seriesId: "b", values: [1] },
            ],
            mode: "grouped",
            groupPadding: 0.2,
        });
        expect(rects.map((rect) => [rect.x, rect.width])).toEqual([
            [5, 40],
            [55, 40],
        ]);
    });

    it("no series: no bar", () => {
        expect(barRects({ band, value, series: [], mode: "grouped" })).toEqual(
            [],
        );
    });
});

describe("barRects: missing values and other spaces", () => {
    it("NaN, an infinite value and a category past the series' end draw no bar", () => {
        const rects = barRects({
            band: createBandScale({
                domain: ["a", "b", "c", "d"],
                range: [0, 400],
            }),
            value,
            series: [
                {
                    seriesId: "s",
                    values: [Number.NaN, Number.POSITIVE_INFINITY, 3],
                },
            ],
            mode: "stacked",
        });
        expect(rects.map((rect) => rect.index)).toEqual([2]);
    });

    it("a value past the last category draws no bar", () => {
        const rects = barRects({
            band,
            value,
            series: [{ seriesId: "s", values: [1, 2, 3, 4] }],
            mode: "grouped",
        });
        expect(rects.map((rect) => rect.index)).toEqual([0, 1]);
    });

    it("on a log axis a bar starts at the base given, and one the axis cannot place is left out", () => {
        const log = createLogScale({ domain: [1, 1000], range: [300, 0] });
        const rects = barRects({
            band,
            value: log,
            series: [{ seriesId: "s", values: [100, -5] }],
            mode: "grouped",
            base: 1,
        });
        expect(rects).toHaveLength(1);
        expect(rects[0]?.y).toBeCloseTo(100);
        expect(rects[0]?.height).toBeCloseTo(200);
        // without a base a log axis has no zero to start from: no bar, no NaN
        expect(
            barRects({
                band,
                value: log,
                series: [{ seriesId: "s", values: [100] }],
                mode: "grouped",
            }),
        ).toEqual([]);
    });

    it("lays out in any band layout: unit bands and values as they are", () => {
        const rects = barRects({
            band: { bandwidth: 0.8, position: (index) => index },
            value: { map: (v) => v },
            series: [
                { seriesId: "a", values: [2, -1] },
                { seriesId: "b", values: [3, 4] },
            ],
            mode: "stacked",
        });
        expect(rects.map(box)).toEqual([
            [0, 0, 0.8, 2],
            [0, 2, 0.8, 3],
            [1, -1, 0.8, 1],
            [1, 0, 0.8, 4],
        ]);
    });
});

describe("barRects: floating bars (a base per category)", () => {
    // value: 10 px per unit, 30 at the top (0 px), -10 at 400 px
    it("spans each bar from its base to its value, vertical and horizontal", () => {
        const series = [
            { seriesId: "r", values: [20, 5], base: [10, 15] },
        ] as const;
        const vertical = barRects({
            band,
            value,
            series,
            mode: "grouped",
        });
        expect(vertical.map(box)).toEqual([
            [0, 100, 100, 100],
            [100, 150, 100, 100],
        ]);
        expect(vertical.map((rect) => [rect.value, rect.base])).toEqual([
            [20, 10],
            [5, 15],
        ]);
        // the anchor is at the value's end, even when it is below the base
        expect(vertical.map((rect) => rect.anchorY)).toEqual([100, 250]);
        const across = createLinearScale({
            domain: [-10, 30],
            range: [0, 400],
        });
        const horizontal = barRects({
            band,
            value: across,
            series,
            mode: "grouped",
            orientation: "horizontal",
        });
        expect(horizontal.map(box)).toEqual([
            [200, 0, 100, 100],
            [150, 100, 100, 100],
        ]);
        expect(horizontal.map((rect) => rect.anchorX)).toEqual([300, 150]);
    });

    it("draws no bar where the base is missing, and a bar from zero where the series has none", () => {
        const rects = barRects({
            band,
            value,
            series: [
                { seriesId: "r", values: [20, 5], base: [Number.NaN, 0] },
                { seriesId: "z", values: [10, 10] },
            ],
            mode: "grouped",
        });
        expect(rects.map((rect) => [rect.seriesId, rect.index])).toEqual([
            ["z", 0],
            ["r", 1],
            ["z", 1],
        ]);
        expect(rects[0]?.base).toBeUndefined();
        expect(rects[1]?.base).toBe(0);
    });

    it("ignores the base in a pile: the stack places the bar", () => {
        const rects = barRects({
            band,
            value,
            series: [
                { seriesId: "a", values: [10], base: [5], stack: "s" },
                { seriesId: "b", values: [10], base: [5], stack: "s" },
            ],
            mode: "grouped",
        });
        expect(rects.map(box)).toEqual([
            [0, 200, 100, 100],
            [0, 100, 100, 100],
        ]);
        expect(rects.every((rect) => rect.base === undefined)).toBe(true);
    });
});
