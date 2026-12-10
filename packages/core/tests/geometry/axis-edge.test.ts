// An axis' edge and the way its ticks point, mirrored in rtl (Epic #43).
import { describe, expect, it } from "vitest";
import { axisEdgePosition, axisOutward } from "../../src/geometry/axis-edge.ts";

const plot = { x: 40, y: 10, width: 400, height: 200 };

describe("axisEdgePosition and axisOutward", () => {
    it("places each edge, the logical ones mirrored in rtl", () => {
        expect(axisEdgePosition(plot, "top", "ltr")).toBe(10);
        expect(axisEdgePosition(plot, "bottom", "ltr")).toBe(210);
        expect(axisEdgePosition(plot, "start", "ltr")).toBe(40);
        expect(axisEdgePosition(plot, "start", "rtl")).toBe(440);
        expect(axisEdgePosition(plot, "end", "ltr")).toBe(440);
        expect(axisEdgePosition(plot, "end", "rtl")).toBe(40);
    });

    it("points away from the plot", () => {
        expect(axisOutward("top", "ltr")).toEqual([0, -1]);
        expect(axisOutward("bottom", "rtl")).toEqual([0, 1]);
        expect(axisOutward("start", "ltr")).toEqual([-1, 0]);
        expect(axisOutward("start", "rtl")).toEqual([1, 0]);
        expect(axisOutward("end", "rtl")).toEqual([-1, 0]);
    });
});
