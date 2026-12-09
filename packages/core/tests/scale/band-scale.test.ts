import { describe, expect, it } from "vitest";
import { scaleAxisTransform } from "../../src/coord/view-transform.ts";
import { createBandScale } from "../../src/scale/create-band-scale.ts";

const letters = ["a", "b", "c", "d"];

describe("createBandScale: padding and alignment", () => {
    it("inner padding is a share of the step, outer padding is in steps", () => {
        const scale = createBandScale({
            domain: letters,
            range: [0, 440],
            paddingInner: 0.5,
            paddingOuter: 0.5,
        });
        // 4 bands - 0.5 + 2 × 0.5 = 4.5 steps
        expect(scale.step).toBeCloseTo(440 / 4.5);
        expect(scale.bandwidth).toBeCloseTo(scale.step / 2);
        // centred: the same space before the first band as after the last
        const before = scale.position(0);
        const after = 440 - (scale.position(3) + scale.bandwidth);
        expect(before).toBeCloseTo(after);
        expect(before).toBeCloseTo(scale.step / 2);
    });

    it("align moves the bands in the space the outer padding leaves", () => {
        const at = (align: number) =>
            createBandScale({
                domain: letters,
                range: [0, 400],
                paddingOuter: 1,
                align,
            });
        expect(at(0).position(0)).toBeCloseTo(0);
        expect(at(1).position(3) + at(1).bandwidth).toBeCloseTo(400);
        expect(at(0.5).position(0)).toBeCloseTo(at(0.5).step);
        // out of range values are clamped
        expect(at(7).position(0)).toBeCloseTo(at(1).position(0));
    });

    it("clamps a padding out of range", () => {
        const scale = createBandScale({
            domain: letters,
            range: [0, 400],
            paddingInner: 3,
            paddingOuter: -2,
        });
        expect(scale.bandwidth).toBe(0);
        expect(Number.isFinite(scale.step)).toBe(true);
        expect(scale.position(0)).toBeGreaterThanOrEqual(0);
    });
});

describe("createBandScale: empty and singleton domains", () => {
    it("no category: a finite step, no band under any pixel, an unknown category is NaN", () => {
        for (const padding of [0, 0.3, 1]) {
            const scale = createBandScale({
                domain: [],
                range: [0, 300],
                paddingInner: padding,
                paddingOuter: padding,
            });
            expect(Number.isFinite(scale.step)).toBe(true);
            expect(Number.isFinite(scale.bandwidth)).toBe(true);
            expect(scale.indexAt(150)).toBe(-1);
            expect(scale.map("a")).toBeNaN();
            expect(scale.shown).toEqual([0, 0]);
        }
    });

    it("one category without padding fills the range", () => {
        const scale = createBandScale({ domain: ["a"], range: [10, 310] });
        expect(scale.position(0)).toBe(10);
        expect(scale.bandwidth).toBe(300);
        expect(scale.indexAt(10)).toBe(0);
        expect(scale.indexAt(309.9)).toBe(0);
        // a band's end belongs to what comes after it
        expect(scale.indexAt(310)).toBe(-1);
    });

    it("one category with padding sits in the middle, inside the range", () => {
        const scale = createBandScale({
            domain: ["a"],
            range: [0, 300],
            paddingInner: 0.2,
            paddingOuter: 0.1,
        });
        // 1 - 0.2 + 0.2 = 1 step: the band is 80 % of the range
        expect(scale.step).toBeCloseTo(300);
        expect(scale.bandwidth).toBeCloseTo(240);
        expect(scale.position(0)).toBeCloseTo(30);
        expect(scale.indexAt(150)).toBe(0);
        expect(scale.indexAt(5)).toBe(-1);
    });

    it("a range with no width: every band at one pixel, none under it", () => {
        const scale = createBandScale({ domain: letters, range: [50, 50] });
        expect(scale.step).toBe(0);
        expect(scale.position(2)).toBe(50);
        expect(scale.indexAt(50)).toBe(-1);
        expect(scale.invert(50)).toBe(0);
    });

    it("a repeated category maps to its last band", () => {
        const scale = createBandScale({
            domain: ["a", "b", "a"],
            range: [0, 300],
        });
        expect(scale.map("a")).toBe(200);
    });
});

describe("createBandScale: the bands shown (zoom and pan)", () => {
    const options = { domain: letters, range: [0, 400] as const };

    it("every band by default", () => {
        const scale = createBandScale(options);
        expect(scale.shown).toEqual([0, 4]);
        expect(scale.position(1)).toBe(100);
    });

    it("shows a span of bands over the whole range; the others lie outside it", () => {
        const scale = createBandScale({ ...options, shown: [1, 3] });
        expect(scale.step).toBe(200);
        expect(scale.position(1)).toBe(0);
        expect(scale.position(2)).toBe(200);
        expect(scale.position(0)).toBe(-200);
        expect(scale.position(3)).toBe(400);
        expect(scale.indexAt(100)).toBe(1);
        expect(scale.indexAt(300)).toBe(2);
        expect(scale.domain).toBe(letters);
    });

    it("a span may start and end inside a band (a smooth pan)", () => {
        const scale = createBandScale({ ...options, shown: [0.5, 2.5] });
        expect(scale.position(0)).toBe(-100);
        expect(scale.position(1)).toBe(100);
        expect(scale.invert(0)).toBe(0.5);
        expect(scale.invert(400)).toBe(2.5);
    });

    it("invert is the place along the bands, the inverse of position", () => {
        for (const shown of [undefined, [1, 3], [0.25, 3.5]] as const) {
            const scale = createBandScale({
                ...options,
                paddingInner: 0.2,
                paddingOuter: 0.1,
                ...(shown ? { shown } : {}),
            });
            for (const index of [0, 1, 2.5, 3]) {
                expect(scale.invert(scale.position(index))).toBeCloseTo(index);
            }
        }
    });

    it("a reversed range mirrors the bands, zoomed or not", () => {
        for (const shown of [undefined, [1, 3]] as const) {
            const extra = {
                paddingInner: 0.2,
                paddingOuter: 0.1,
                ...(shown ? { shown } : {}),
            };
            const ltr = createBandScale({ ...options, ...extra });
            const rtl = createBandScale({
                ...options,
                ...extra,
                range: [400, 0],
            });
            for (let i = 0; i < 4; i++) {
                // a band's lower coordinate, mirrored
                expect(rtl.position(i)).toBeCloseTo(
                    400 - ltr.position(i) - ltr.bandwidth,
                );
                const middle = rtl.position(i) + rtl.bandwidth / 2;
                if (middle >= 0 && middle <= 400) {
                    expect(rtl.indexAt(middle)).toBe(i);
                }
            }
            expect(rtl.invert(rtl.position(1) + rtl.bandwidth)).toBeCloseTo(1);
        }
    });

    it("a span that is empty or not finite shows every band", () => {
        for (const shown of [
            [2, 2],
            [3, 1],
            [Number.NaN, 2],
            [0, Number.POSITIVE_INFINITY],
        ] as const) {
            expect(createBandScale({ ...options, shown }).shown).toEqual([
                0, 4,
            ]);
        }
    });

    it("as a transform: band i is the places i to i + bandwidth ÷ step, straight", () => {
        for (const range of [
            [0, 400],
            [400, 0],
        ] as const) {
            const scale = createBandScale({
                domain: letters,
                range,
                paddingInner: 0.2,
                paddingOuter: 0.1,
                shown: [0.5, 3],
            });
            const transform = scaleAxisTransform(scale);
            expect(transform.straight).toBe(true);
            for (let i = 0; i < 4; i++) {
                const a = transform.map(i);
                const b = transform.map(i + 0.8);
                expect(Math.min(a, b)).toBeCloseTo(scale.position(i));
                expect(Math.abs(b - a)).toBeCloseTo(scale.bandwidth);
                expect(transform.invert(a)).toBeCloseTo(i);
            }
        }
    });
});
