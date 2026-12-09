import { describe, expect, it } from "vitest";
import {
    createLinearScale,
    niceLinearDomain,
} from "../../src/scale/create-linear-scale.ts";
import { linearTickStep, linearTicks } from "../../src/tick/linear-ticks.ts";

const isNegativeZero = (value: number) => Object.is(value, -0);

describe("linearTicks: exact decimals", () => {
    it("0.1 steps are the decimals themselves", () => {
        expect(linearTicks(0, 1, 10)).toEqual([
            0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1,
        ]);
        expect(linearTicks(-0.3, 0.3, 6)).toEqual([
            -0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3,
        ]);
        expect(linearTicks(1.1, 1.5, 4)).toEqual([1.1, 1.2, 1.3, 1.4, 1.5]);
    });

    it("small steps: every tick prints as the decimal it is", () => {
        for (const [start, end, count] of [
            [0, 0.001, 10],
            [0.02, 0.07, 5],
            [-0.5, 0.5, 20],
            [99.9, 100.1, 4],
            [0, 1e-7, 5],
        ] as const) {
            for (const tick of linearTicks(start, end, count)) {
                // no trail of float noise: at most a few significant digits
                expect(String(tick).replace(/e.*$/, "").length).toBeLessThan(
                    10,
                );
            }
        }
        expect(linearTicks(0.02, 0.07, 5)).toEqual([
            0.02, 0.03, 0.04, 0.05, 0.06, 0.07,
        ]);
    });

    it("an end that is a tick but for its last bit keeps its tick", () => {
        // 0.1 × 3 is 0.30000000000000004
        expect(linearTicks(0.1 * 3, 0.5, 2)).toEqual([0.3, 0.4, 0.5]);
        expect(linearTicks(0, 0.1 * 3, 3)).toEqual([0, 0.1, 0.2, 0.3]);
        const [low, high] = niceLinearDomain([0.13, 0.27], 5);
        const ticks = linearTicks(low, high, 5);
        expect(ticks[0]).toBeCloseTo(low, 12);
        expect(ticks.at(-1)).toBeCloseTo(high, 12);
    });
});

describe("linearTicks: never -0", () => {
    it("zero is 0 in a domain that starts below it", () => {
        for (const [start, end, count] of [
            [-0.5, 1, 3],
            [-1, 1, 4],
            [-0.05, 0.05, 2],
            [-1e9, 1e9, 4],
            [-0.4, 0, 4],
            [-3, 0, 3],
        ] as const) {
            const ticks = linearTicks(start, end, count);
            expect(ticks).toContain(0);
            expect(ticks.some(isNegativeZero)).toBe(false);
        }
    });

    it("a domain of -0 has the tick 0", () => {
        const ticks = linearTicks(-0, -0, 5);
        expect(ticks).toEqual([0]);
        expect(isNegativeZero(ticks[0] as number)).toBe(false);
    });
});

describe("linearTicks: degenerate domains", () => {
    it("a domain with no width has one tick: its value", () => {
        expect(linearTicks(5, 5, 10)).toEqual([5]);
        expect(linearTicks(0, 0, 10)).toEqual([0]);
        expect(linearTicks(-2.5, -2.5, 3)).toEqual([-2.5]);
        expect(linearTicks(1e15, 1e15, 10)).toEqual([1e15]);
    });

    it("a domain that is not finite has none, and nothing throws", () => {
        expect(linearTicks(Number.NaN, Number.NaN, 5)).toEqual([]);
        expect(linearTicks(Number.NaN, 5, 5)).toEqual([]);
        expect(linearTicks(0, Number.POSITIVE_INFINITY, 5)).toEqual([]);
        expect(
            linearTicks(Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY, 5),
        ).toEqual([]);
        expect(
            linearTicks(Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, 5),
        ).toEqual([]);
    });

    it("a count that is zero, negative or not a number: no tick", () => {
        expect(linearTicks(0, 10, 0)).toEqual([]);
        expect(linearTicks(0, 10, -3)).toEqual([]);
        expect(linearTicks(0, 10, Number.NaN)).toEqual([]);
        expect(linearTickStep(0, 10, 0)).toBe(0);
    });

    it("a count beyond reason is capped: the call returns", () => {
        const ticks = linearTicks(0, 1, 1e12);
        expect(ticks.length).toBeLessThanOrEqual(2001);
        expect(ticks[0]).toBe(0);
        expect(ticks.at(-1)).toBe(1);
    });
});

describe("linearTicks: magnitudes", () => {
    it("huge values a few units apart", () => {
        expect(linearTicks(1e15, 1e15 + 10, 5)).toEqual([
            1e15,
            1e15 + 2,
            1e15 + 4,
            1e15 + 6,
            1e15 + 8,
            1e15 + 10,
        ]);
    });

    it("±1e50: 1-2-5 steps of its own magnitude", () => {
        const ticks = linearTicks(-1e50, 1e50, 4);
        expect(ticks).toHaveLength(5);
        expect(ticks[2]).toBe(0);
        expect(ticks[0]).toBeCloseTo(-1e50, -40);
        expect(ticks.at(-1)).toBeCloseTo(1e50, -40);
        const step = linearTickStep(-1e50, 1e50, 4);
        expect(step / 1e49).toBeCloseTo(5);
    });

    it("tiny values", () => {
        const ticks = linearTicks(0, 5e-300, 5);
        expect(ticks.length).toBeGreaterThanOrEqual(5);
        expect(ticks.every(Number.isFinite)).toBe(true);
    });

    it("the largest finite span has no step it can count: no tick, no throw", () => {
        expect(linearTicks(-Number.MAX_VALUE, Number.MAX_VALUE, 5)).toEqual([]);
    });
});

describe("linearTicks: descending domains", () => {
    it("the same ticks, ascending, as the domain the other way", () => {
        for (const [start, end] of [
            [10, 0],
            [0.35, 0.1],
            [5, -5],
            [-20, -80],
        ] as const) {
            expect(linearTicks(start, end, 5)).toEqual(
                linearTicks(end, start, 5),
            );
        }
    });
});

describe("createLinearScale: edge cases", () => {
    it("a descending domain maps, inverts, clamps and nices as an ascending one mirrored", () => {
        const down = createLinearScale({ domain: [100, 0], range: [0, 200] });
        expect(down.map(100)).toBe(0);
        expect(down.map(25)).toBe(150);
        expect(down.invert(150)).toBe(25);
        const clamped = createLinearScale({
            domain: [100, 0],
            range: [0, 200],
            clamp: true,
        });
        expect(clamped.map(150)).toBe(0);
        expect(clamped.map(-50)).toBe(200);
        expect(clamped.invert(-40)).toBe(100);
        expect(
            createLinearScale({ domain: [97, 3], range: [0, 1] }).nice(5)
                .domain,
        ).toEqual([100, 0]);
        expect(niceLinearDomain([0.9, -0.9], 4)).toEqual([1, -1]);
    });

    it("a domain with no width maps every value to the middle; nice keeps it", () => {
        for (const value of [0, 5, 1e15, -3]) {
            const flat = createLinearScale({
                domain: [value, value],
                range: [0, 100],
            });
            expect(flat.map(value)).toBe(50);
            expect(flat.map(value + 1)).toBe(50);
            expect(flat.invert(70)).toBe(value);
            expect(flat.nice().domain).toEqual([value, value]);
        }
    });

    it("a range with no width inverts to the domain's start", () => {
        const scale = createLinearScale({ domain: [2, 8], range: [40, 40] });
        expect(scale.map(5)).toBe(40);
        expect(scale.invert(40)).toBe(2);
    });

    it("a domain that is not finite maps to NaN and never throws", () => {
        for (const domain of [
            [Number.NaN, 1],
            [0, Number.NaN],
            [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY],
        ] as const) {
            const scale = createLinearScale({ domain, range: [0, 100] });
            expect(scale.map(0.5)).toBeNaN();
            expect(() => scale.nice()).not.toThrow();
            expect(() => scale.invert(50)).not.toThrow();
        }
    });

    it("±1e50 maps without overflow", () => {
        const scale = createLinearScale({
            domain: [-1e50, 1e50],
            range: [0, 100],
        });
        expect(scale.map(0)).toBeCloseTo(50);
        expect(scale.map(1e50)).toBeCloseTo(100);
        expect(scale.invert(25)).toBeCloseTo(-5e49, -40);
        expect(scale.nice(4).domain).toEqual([-1e50, 1e50]);
    });

    it("nice lands on exact ticks and never returns -0", () => {
        const [low, high] = niceLinearDomain([-0.2, 0.9], 4);
        expect(low).toBe(-0.2);
        expect(high).toBe(1);
        for (const domain of [
            [-0, 7],
            [-0.01, 7],
            [-7, -0],
            [-7, 0.01],
        ] as const) {
            const nice = niceLinearDomain(domain, 4);
            expect(Object.is(nice[0], -0) || Object.is(nice[1], -0)).toBe(
                false,
            );
        }
    });
});
