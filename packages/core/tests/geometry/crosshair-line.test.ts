// A crosshair line through the hovered point, on a band's middle, or at the pointer (Epic #43).
import { describe, expect, it } from "vitest";
import type { AxisView, Hover } from "../../src/engine/engine-types.ts";
import { crosshairLine } from "../../src/geometry/crosshair-line.ts";
import { createBandScale } from "../../src/scale/create-band-scale.ts";
import { createLinearScale } from "../../src/scale/create-linear-scale.ts";

const plot = { x: 0, y: 0, width: 300, height: 100 };
const hover: Hover = {
    x: 110,
    y: 40,
    target: { seriesId: "a", index: 1, x: 1, y: 2, px: 100, py: 50 },
};
const axis = (scale: unknown) => ({ scale }) as unknown as AxisView;

describe("crosshairLine", () => {
    it("goes through the point under the pointer when it snaps, else the pointer", () => {
        expect(crosshairLine(hover, plot, "x", undefined, true)).toEqual({
            position: 100,
            value: undefined,
            x1: 100,
            x2: 100,
            y1: 0,
            y2: 100,
        });
        expect(crosshairLine(hover, plot, "y", undefined, false)).toMatchObject(
            { position: 40, x1: 0, x2: 300, y1: 40, y2: 40 },
        );
    });

    it("gives the axis' value at the line", () => {
        const linear = axis(
            createLinearScale({ domain: [0, 300], range: [0, 300] }),
        );
        expect(crosshairLine(hover, plot, "x", linear, true).value).toBe(100);
    });

    it("stands on the middle of the band on a band axis", () => {
        const band = axis(
            createBandScale({
                domain: ["a", "b", "c"],
                range: [0, 300],
                paddingInner: 0,
                paddingOuter: 0,
            }),
        );
        const free = { ...hover, target: null };
        expect(crosshairLine(free, plot, "x", band, true)).toMatchObject({
            position: 150,
            value: 1,
        });
        expect(crosshairLine(free, plot, "x", band, false).position).toBe(110);
    });
});
