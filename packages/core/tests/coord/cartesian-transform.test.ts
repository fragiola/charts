import { describe, expect, it } from "vitest";
import { cartesianTransform } from "../../src/coord/cartesian-transform.ts";
import { identityTransform } from "../../src/coord/view-transform.ts";
import type { AxisScale, AxisView } from "../../src/engine/engine-types.ts";
import { createBandScale } from "../../src/scale/create-band-scale.ts";
import { createLinearScale } from "../../src/scale/create-linear-scale.ts";
import { pointScale } from "../../src/scale/point-scale.ts";

const axis = (axisId: string, dimension: "x" | "y", scale: AxisScale) =>
    ({
        axisId,
        dimension,
        scale,
        domain: [0, 1],
        zoomed: false,
        ticks: [],
    }) as AxisView;

describe("cartesianTransform", () => {
    it("maps a category index to its band's middle, as the series' points are placed", () => {
        const band = createBandScale({
            domain: ["a", "b", "c"],
            range: [300, 0],
            paddingInner: 0.2,
        });
        const value = createLinearScale({ domain: [0, 10], range: [0, 500] });
        const transform = cartesianTransform(
            { c: axis("c", "y", band), v: axis("v", "x", value) },
            "v",
            "c",
        );
        expect(transform).not.toBe(identityTransform());
        for (const index of [0, 1, 2]) {
            expect(transform.y.map(index)).toBeCloseTo(
                pointScale(band).map(index),
                9,
            );
        }
        expect(transform.x.map(4)).toBe(200);
    });

    it("is the identity when an axis is missing", () => {
        const value = createLinearScale({ domain: [0, 10], range: [0, 500] });
        expect(
            cartesianTransform({ v: axis("v", "x", value) }, "v", "none"),
        ).toBe(identityTransform());
    });
});
