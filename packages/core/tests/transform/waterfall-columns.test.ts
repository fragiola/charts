import { describe, expect, it } from "vitest";
import { waterfallColumns } from "../../src/transform/waterfall-columns.ts";

const list = (values: Float64Array) => [...values];

describe("waterfallColumns", () => {
    it("floats each step from the running sum before it to the sum after it", () => {
        const { y, fields } = waterfallColumns([100, 30, -50, 20]);
        expect(list(fields.base)).toEqual([0, 100, 130, 80]);
        expect(list(y)).toEqual([100, 130, 80, 100]);
        expect(list(fields.delta)).toEqual([100, 30, -50, 20]);
        expect(list(fields.total)).toEqual([100, 130, 80, 100]);
    });

    it("a negative step ends below its base (data-decreasing)", () => {
        const { y, fields } = waterfallColumns([10, -4]);
        expect((y[1] as number) < (fields.base[1] as number)).toBe(true);
    });

    it("a total column starts at zero and holds the sum so far, without changing it", () => {
        const { y, fields } = waterfallColumns([100, 30, 999, -50, 0], {
            totals: [2, 4],
        });
        expect(list(fields.base)).toEqual([0, 100, 0, 130, 0]);
        expect(list(y)).toEqual([100, 130, 130, 80, 80]);
        expect(list(fields.delta)).toEqual([100, 30, 130, -50, 80]);
        expect(list(fields.total)).toEqual([100, 130, 130, 80, 80]);
    });

    it("a step that is no number is a gap; the sum goes on", () => {
        const { y, fields } = waterfallColumns([10, Number.NaN, 5]);
        expect(list(y)).toEqual([10, Number.NaN, 15]);
        expect(list(fields.base)).toEqual([0, Number.NaN, 10]);
        expect(list(fields.delta)).toEqual([10, Number.NaN, 5]);
        expect(list(fields.total)).toEqual([10, Number.NaN, 15]);
    });

    it("nothing in, nothing out", () => {
        expect(waterfallColumns([]).y.length).toBe(0);
    });
});
