import { describe, expect, it } from "vitest";
import { floatColumn } from "../../src/data/float-column.ts";

describe("floatColumn", () => {
    it("returns a Float64Array itself", () => {
        const values = Float64Array.of(1, 2);
        expect(floatColumn(values)).toBe(values);
    });

    it("copies numbers, dates and gaps", () => {
        expect(floatColumn([1, new Date(5), null, undefined])).toEqual(
            Float64Array.of(1, 5, Number.NaN, Number.NaN),
        );
        expect(floatColumn(Uint8Array.of(1, 2))).toEqual(Float64Array.of(1, 2));
        expect(floatColumn([])).toEqual(new Float64Array(0));
    });

    it("is undefined for what is not an array of numbers or dates", () => {
        expect(floatColumn(["a"])).toBeUndefined();
        expect(floatColumn("12")).toBeUndefined();
        expect(floatColumn({ length: 2 })).toBeUndefined();
        expect(floatColumn(BigInt64Array.of(1n))).toBeUndefined();
        expect(floatColumn(new DataView(new ArrayBuffer(8)))).toBeUndefined();
    });
});
