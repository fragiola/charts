import { describe, expect, it } from "vitest";
import { sizeRadius } from "../../src/scale/size-radius.ts";

describe("sizeRadius", () => {
    it("follows √(size / max) between the bounds: the area grows with the size", () => {
        const range = [2, 24] as const;
        expect(sizeRadius(400, 400, range)).toBe(24);
        expect(sizeRadius(100, 400, range)).toBe(13);
        expect(sizeRadius(25, 400, range)).toBe(7.5);
        // a size near zero is the smallest bubble
        expect(sizeRadius(1e-12, 400, range)).toBeCloseTo(2);
        // four times the size, twice the radius above the floor
        const floor = [0, 40] as const;
        expect(sizeRadius(64, 64, floor)).toBe(2 * sizeRadius(16, 64, floor));
    });

    it("draws no point for a size of 0, below 0 or not a number", () => {
        for (const size of [0, -4, Number.NaN, Number.POSITIVE_INFINITY]) {
            expect(sizeRadius(size, 10, [2, 24])).toBe(0);
        }
        // no scale (every size 0 or below): no point
        expect(sizeRadius(5, 0, [2, 24])).toBe(0);
        // above the top (a size the scale did not count): the largest bubble
        expect(sizeRadius(20, 10, [2, 24])).toBe(24);
    });
});
