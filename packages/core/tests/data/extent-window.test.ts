import { describe, expect, it } from "vitest";
import { createExtentWindow } from "../../src/data/extent-window.ts";

describe("createExtentWindow", () => {
    it("has no extreme while empty", () => {
        const window = createExtentWindow();
        expect(window.low()).toBe(Number.POSITIVE_INFINITY);
        expect(window.high()).toBe(Number.NEGATIVE_INFINITY);
    });

    it("answers the extremes of the points pushed and not dropped, as a scan would", () => {
        let seed = 3;
        const next = () => {
            seed = (seed * 16807) % 2147483647;
            return seed / 2147483647;
        };
        const window = createExtentWindow();
        const values: number[] = [];
        let start = 0;
        for (let step = 0; step < 2000; step++) {
            // runs of rising, falling and repeated values, so both queues grow and empty
            const value =
                step % 300 < 100
                    ? step
                    : step % 300 < 200
                      ? -step
                      : Math.round(next() * 5);
            window.push(values.length, value);
            values.push(value);
            if (next() < 0.4) {
                start = Math.min(
                    values.length - 1,
                    start + Math.floor(next() * 4),
                );
                window.dropBefore(start);
            }
            const left = values.slice(start);
            expect(window.low()).toBe(Math.min(...left));
            expect(window.high()).toBe(Math.max(...left));
        }
        window.dropBefore(values.length);
        expect(window.low()).toBe(Number.POSITIVE_INFINITY);
    });
});
