import { describe, expect, it } from "vitest";
import { backingStore } from "../../src/geometry/backing-store.ts";

describe("backingStore", () => {
    it("is the CSS size times the ratio, in whole device pixels", () => {
        expect(backingStore(400, 200, 2)).toEqual({
            width: 800,
            height: 400,
            scaleX: 2,
            scaleY: 2,
        });
    });

    it("corrects the scale for the rounding, so CSS pixels map exactly onto the store", () => {
        const store = backingStore(100.5, 50.25, 1.5);
        expect(store.width).toBe(151);
        expect(store.height).toBe(75);
        expect(store.scaleX * 100.5).toBeCloseTo(151, 10);
        expect(store.scaleY * 50.25).toBeCloseTo(75, 10);
    });

    it("keeps an empty size empty and a bad ratio at 1", () => {
        expect(backingStore(0, 0, 2)).toEqual({
            width: 0,
            height: 0,
            scaleX: 2,
            scaleY: 2,
        });
        expect(backingStore(10, 10, 0).width).toBe(10);
    });

    it("takes the canvas' own device size where the browser tells it, while it agrees with the CSS size", () => {
        // 300.3 CSS px at 1.5 is 450.45: the browser laid it out on 451 device pixels
        const store = backingStore(300.3, 100, 1.5, {
            width: 451,
            height: 150,
        });
        expect(store.width).toBe(451);
        expect(store.height).toBe(150);
        expect(store.scaleX * 300.3).toBeCloseTo(451, 10);
        // a size measured before a resize, or in other units: left out
        expect(
            backingStore(300.3, 100, 1.5, { width: 301, height: 100 }).width,
        ).toBe(450);
        expect(
            backingStore(600, 100, 1.5, { width: 451, height: 150 }).width,
        ).toBe(900);
    });
});
