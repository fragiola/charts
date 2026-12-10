import { describe, expect, it } from "vitest";
import { pointFields } from "../../src/data/point-fields.ts";

describe("pointFields", () => {
    it("reads every field of a series at an index; a gap is NaN", () => {
        const series = {
            x: Float64Array.of(0, 1),
            y: Float64Array.of(1, 2),
            fields: {
                base: Float64Array.of(0, Number.NaN),
                size: Float64Array.of(3, 4),
            },
        };
        expect(pointFields(series, 0)).toEqual({ base: 0, size: 3 });
        expect(pointFields(series, 1)).toEqual({ base: Number.NaN, size: 4 });
    });

    it("is undefined for a series with no fields, or none", () => {
        const x = Float64Array.of(0);
        expect(pointFields({ x, y: x }, 0)).toBeUndefined();
        expect(pointFields({ x, y: x, fields: {} }, 0)).toBeUndefined();
        expect(pointFields(undefined, 0)).toBeUndefined();
    });
});
