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
            fields: [],
        });
        expect(pointValues(target, bars("horizontal"))).toEqual({
            alongAxisId: "y",
            along: 2,
            valueAxisId: "x",
            value: 10,
            fields: [],
        });
        expect(pointValues(target, undefined)).toMatchObject({
            along: 10,
            value: 20,
        });
    });
});

describe("pointValues: a ranged point's base", () => {
    const ranged = { ...target, fields: { base: 5, delta: 15 } };
    it("lists the base of a bar or an area on its value axis; no other field", () => {
        expect(pointValues(ranged, bars("vertical")).fields).toEqual([
            { field: "base", axisId: "y", value: 5 },
        ]);
        expect(pointValues(ranged, bars("horizontal")).fields).toEqual([
            { field: "base", axisId: "x", value: 5 },
        ]);
    });

    it("leaves it out for a stacked series, a line, and a point with no base", () => {
        const stacked = { ...bars("vertical"), stack: {} } as SeriesView;
        const line = { ...bars("vertical"), kind: "line" } as SeriesView;
        expect(pointValues(ranged, stacked).fields).toEqual([]);
        expect(pointValues(ranged, line).fields).toEqual([]);
        expect(pointValues(target, bars("vertical")).fields).toEqual([]);
    });
});

describe("pointValues: a ranked point's value", () => {
    const ranked = { ...target, fields: { value: 42 } };
    const line = { ...bars("vertical"), kind: "line" } as SeriesView;
    it("lists the value a rank was made from, written on the value axis", () => {
        expect(pointValues(ranked, line).fields).toEqual([
            { field: "value", axisId: "y", value: 42 },
        ]);
    });

    it("follows a range's base", () => {
        const both = { ...target, fields: { base: 5, value: 42 } };
        expect(
            pointValues(both, bars("vertical")).fields.map(
                (entry) => entry.field,
            ),
        ).toEqual(["base", "value"]);
    });
});
