import { describe, expect, it } from "vitest";
import { windowRows } from "../../src/table/window-rows.ts";

describe("windowRows", () => {
    it("renders the rows in view and the overscan, with the space around them", () => {
        const window = windowRows({
            rowCount: 1000,
            rowHeight: 20,
            scrollTop: 2000,
            viewHeight: 100,
            overscan: 2,
        });
        // rows 100 to 104 fill the view exactly, two more each side
        expect(window).toEqual({
            start: 98,
            end: 107,
            before: 98 * 20,
            after: (1000 - 107) * 20,
            height: 20_000,
        });
    });

    it("renders no row past the view: a sixth row only when the view cuts two rows", () => {
        const options = {
            rowCount: 1000,
            rowHeight: 20,
            viewHeight: 100,
            overscan: 0,
        };
        expect(windowRows({ ...options, scrollTop: 2000 })).toMatchObject({
            start: 100,
            end: 105,
        });
        expect(windowRows({ ...options, scrollTop: 2010 })).toMatchObject({
            start: 100,
            end: 106,
        });
        // a view that is not a whole number of rows
        expect(
            windowRows({ ...options, viewHeight: 90, scrollTop: 0 }),
        ).toMatchObject({ start: 0, end: 5 });
        // fractions that floating point does not hold exactly
        expect(
            windowRows({
                ...options,
                rowHeight: 0.1,
                viewHeight: 0.3,
                scrollTop: 0.1,
            }),
        ).toMatchObject({ start: 1, end: 4 });
    });

    it("stays inside the rows at both ends, and is empty for no row", () => {
        const options = {
            rowCount: 10,
            rowHeight: 20,
            viewHeight: 100,
            overscan: 8,
        };
        expect(windowRows({ ...options, scrollTop: 0 })).toMatchObject({
            start: 0,
            end: 10,
            before: 0,
            after: 0,
        });
        expect(windowRows({ ...options, scrollTop: 9999 })).toMatchObject({
            start: 0,
            end: 10,
        });
        expect(windowRows({ ...options, rowCount: 0, scrollTop: 0 })).toEqual({
            start: 0,
            end: 0,
            before: 0,
            after: 0,
            height: 0,
        });
    });

    it("keeps a table taller than a browser allows at the cap, and still reaches every row", () => {
        const options = {
            rowCount: 10_000_000,
            rowHeight: 24,
            viewHeight: 240,
            overscan: 4,
        };
        const top = windowRows({ ...options, scrollTop: 0 });
        expect(top.height).toBe(15_000_000);
        expect(top.start).toBe(0);
        expect(top.before).toBe(0);
        const end = windowRows({
            ...options,
            scrollTop: top.height - options.viewHeight,
        });
        expect(end.end).toBe(10_000_000);
        expect(end.after).toBe(0);
        // the last row ends where the scroll range ends
        expect(end.before + (end.end - end.start) * 24).toBe(15_000_000);
        const middle = windowRows({
            ...options,
            scrollTop: (top.height - options.viewHeight) / 2,
        });
        expect(middle.start).toBeGreaterThan(4_999_000);
        expect(middle.end).toBeLessThan(5_001_000);
        // the rendered rows are under the view, whatever the scale
        expect(middle.before).toBeLessThanOrEqual(
            (top.height - options.viewHeight) / 2,
        );
        expect(
            middle.before + (middle.end - middle.start) * 24,
        ).toBeGreaterThanOrEqual((top.height - options.viewHeight) / 2 + 240);
        expect(
            middle.before + (middle.end - middle.start) * 24 + middle.after,
        ).toBe(15_000_000);
    });

    it("takes its own cap", () => {
        const window = windowRows({
            rowCount: 1000,
            rowHeight: 20,
            scrollTop: 900,
            viewHeight: 100,
            overscan: 0,
            maxHeight: 1000,
        });
        expect(window.height).toBe(1000);
        expect(window.end).toBe(1000);
    });
});
