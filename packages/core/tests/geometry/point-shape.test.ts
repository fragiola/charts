import { describe, expect, it } from "vitest";
import { createPathData } from "../../src/curve/create-path-data.ts";
import {
    POINT_SHAPES,
    pointShapeCovers,
    pointShapeOf,
    pointShapePath,
    tracePointShape,
} from "../../src/geometry/point-shape.ts";

const path = (shape: (typeof POINT_SHAPES)[number]) => {
    const data = createPathData();
    tracePointShape(data, shape, 10, 20, 6);
    expect(pointShapePath(shape, 10, 20, 6)).toBe(data.toString());
    return data.toString();
};

describe("point shapes", () => {
    it("names the shapes, and reads a token's value as one", () => {
        expect(POINT_SHAPES).toEqual([
            "square",
            "circle",
            "diamond",
            "triangle",
            "cross",
        ]);
        expect(pointShapeOf("diamond")).toBe("diamond");
        expect(pointShapeOf("")).toBeUndefined();
        expect(pointShapeOf("star")).toBeUndefined();
    });

    it("traces each polygon inside the square of its size, closed; a circle is the caller's arc", () => {
        expect(path("square")).toBe("M7,17L13,17L13,23L7,23Z");
        expect(path("diamond")).toBe("M10,17L13,20L10,23L7,20Z");
        expect(path("triangle")).toBe("M10,17L13,23L7,23Z");
        expect(path("cross")).toBe(
            "M9,17L11,17L11,19L13,19L13,21L11,21L11,23L9,23L9,21L7,21L7,19L9,19Z",
        );
        expect(path("circle")).toBe("");
    });

    it("covers the same places its path encloses: what the raster and the WebGL painters test", () => {
        const corners: Record<string, [number, number][]> = {
            square: [
                [-3, -3],
                [3, 3],
            ],
            circle: [
                [0, -3],
                [3, 0],
            ],
            diamond: [
                [0, -3],
                [1.5, 1.5],
            ],
            triangle: [
                [0, -3],
                [3, 3],
                [-3, 3],
            ],
            cross: [
                [1, -3],
                [3, 1],
            ],
        };
        const outside: Record<string, [number, number]> = {
            square: [3.1, 0],
            circle: [2.5, 2.5],
            diamond: [2, 2],
            triangle: [2, -2],
            cross: [2, 2],
        };
        for (const shape of POINT_SHAPES) {
            for (const [dx, dy] of corners[shape] ?? []) {
                expect(pointShapeCovers(shape, dx, dy, 3), shape).toBe(true);
            }
            const [dx, dy] = outside[shape] ?? [0, 0];
            expect(pointShapeCovers(shape, dx, dy, 3), shape).toBe(false);
            expect(pointShapeCovers(shape, 0, 0, 3), shape).toBe(true);
        }
    });
});
