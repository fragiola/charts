// One value of an axis as the app's formatter writes it (the tooltip's and the data table's default
// text in every adapter).
import { describe, expect, it } from "vitest";
import { axisValueText } from "../../src/engine/axis-value-text.ts";
import type { AxisView } from "../../src/engine/engine-types.ts";
import type { AxisDescriptor } from "../../src/model/chart-types.ts";

const AXIS = { axisId: "x" } as AxisView;
const AXES: readonly AxisDescriptor[] = [
    { id: "x", dimension: "x", scale: "band", categories: ["jan", "feb"] },
    { id: "y", dimension: "y", scale: "linear" },
];
const format = {
    value: (axis: AxisView, value: number, options: object) =>
        `${axis.axisId}:${value}:${JSON.stringify(options)}`,
};

describe("axisValueText", () => {
    it("writes a value with the axis' categories when it has them", () => {
        expect(axisValueText(format, { x: AXIS }, AXES, "x", 1)).toBe(
            'x:1:{"categories":["jan","feb"]}',
        );
        const y = { axisId: "y" } as AxisView;
        expect(axisValueText(format, { y }, AXES, "y", 3)).toBe("y:3:{}");
    });

    it("is empty without a format, an axis id or a drawn axis", () => {
        expect(axisValueText(undefined, { x: AXIS }, AXES, "x", 1)).toBe("");
        expect(axisValueText(format, { x: AXIS }, AXES, undefined, 1)).toBe("");
        expect(axisValueText(format, {}, AXES, "x", 1)).toBe("");
        expect(axisValueText(format, undefined, AXES, "x", 1)).toBe("");
    });
});
