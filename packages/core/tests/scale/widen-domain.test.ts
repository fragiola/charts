import { describe, expect, it } from "vitest";
import { widenDomain } from "../../src/scale/widen-domain.ts";

describe("widenDomain", () => {
    it("keeps a domain that has a width, whatever its direction", () => {
        const domain = [3, 9] as const;
        expect(widenDomain(domain)).toBe(domain);
        expect(widenDomain([9, 3])).toEqual([9, 3]);
    });

    it("all-zero data: [0, 1]", () => {
        expect(widenDomain([0, 0])).toEqual([0, 1]);
        expect(widenDomain([-0, -0])).toEqual([0, 1]);
    });

    it("flat data and a single point: half the value each side", () => {
        expect(widenDomain([10, 10])).toEqual([5, 15]);
        expect(widenDomain([-10, -10])).toEqual([-15, -5]);
        expect(widenDomain([1e15, 1e15])).toEqual([5e14, 1.5e15]);
        const [low, high] = widenDomain([1e-9, 1e-9]);
        expect(low).toBeCloseTo(5e-10, 20);
        expect(high).toBeCloseTo(1.5e-9, 20);
    });

    it("a single instant: the day around it", () => {
        const at = Date.UTC(2026, 2, 8, 12);
        expect(widenDomain([at, at], "time")).toEqual([
            at - 43_200_000,
            at + 43_200_000,
        ]);
    });

    it("one value on a log axis: a decade each side", () => {
        expect(widenDomain([100, 100], "log")).toEqual([10, 1000]);
        expect(widenDomain([0, 0], "log")).toEqual([1, 10]);
    });

    it("no data, or a domain that is not finite: the scale's default", () => {
        expect(widenDomain(undefined)).toEqual([0, 1]);
        expect(widenDomain(undefined, "log")).toEqual([1, 10]);
        expect(widenDomain([Number.NaN, 4])).toEqual([0, 1]);
        expect(widenDomain([0, Number.POSITIVE_INFINITY])).toEqual([0, 1]);
        expect(widenDomain([-1e50, 1e50])).toEqual([-1e50, 1e50]);
    });
});
