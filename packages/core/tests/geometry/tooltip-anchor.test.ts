// A tooltip's anchor and a point's values as its series reads them (Epic #43).
import { describe, expect, it } from "vitest";
import type { SeriesView } from "../../src/engine/engine-types.ts";
import {
    pointValues,
    tooltipAnchor,
} from "../../src/geometry/tooltip-anchor.ts";

const target = { seriesId: "a", index: 2, x: 10, y: 20, px: 100, py: 50 };
const hover = { x: 104, y: 70, target };
const bars = (orientation: "vertical" | "horizontal") =>
    ({
        kind: "bar",
        orientation,
        xAxisId: "x",
        yAxisId: "y",
    }) as unknown as SeriesView;

describe("tooltipAnchor", () => {
    it("is the point, or the place along the axis and the pointer across it", () => {
        expect(tooltipAnchor("point", hover, target, undefined)).toEqual({
            x: 100,
            y: 50,
        });
        expect(tooltipAnchor("axis", hover, target, undefined)).toEqual({
            x: 100,
            y: 70,
        });
        expect(
            tooltipAnchor("axis", hover, target, bars("horizontal")),
        ).toEqual({ x: 104, y: 50 });
    });
});

describe("pointValues", () => {
    it("reads a bar's place as its category and a horizontal bar's value as its x", () => {
        expect(pointValues(target, bars("vertical"))).toEqual({
            alongAxisId: "x",
            along: 2,
            valueAxisId: "y",
            value: 20,
        });
        expect(pointValues(target, bars("horizontal"))).toEqual({
            alongAxisId: "y",
            along: 2,
            valueAxisId: "x",
            value: 10,
        });
        expect(pointValues(target, undefined)).toMatchObject({
            along: 10,
            value: 20,
        });
    });
});
