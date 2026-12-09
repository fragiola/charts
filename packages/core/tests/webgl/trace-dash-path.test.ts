// A dashed line's vertices on WebGL (Issue #36): the view's points traced as the canvas traces
// them, with how far along its run each vertex is (a canvas starts its dash list again at each
// subpath).
import { describe, expect, it } from "vitest";
import { traceDashPath } from "../../src/webgl/trace-dash-path.ts";

/** `[x, y, along]` per vertex. */
const vertices = (path: Float32Array) =>
    Array.from({ length: path.length / 4 }, (_, i) => [
        path[i * 4] as number,
        path[i * 4 + 1] as number,
        path[i * 4 + 2] as number,
    ]);

describe("traceDashPath", () => {
    it("gives each vertex its distance from its run's start", () => {
        const path = traceDashPath(Float32Array.of(0, 0, 3, 4, 3, 10), 3);
        expect(vertices(path)).toEqual([
            [0, 0, 0],
            [3, 4, 5],
            [3, 10, 11],
        ]);
    });

    it("breaks at a missing point: a vertex of NaN between the runs, each from 0", () => {
        const points = Float32Array.of(
            0,
            0,
            10,
            0,
            Number.NaN,
            Number.NaN,
            20,
            0,
            30,
            0,
        );
        const [a, b, gap, c, d] = vertices(traceDashPath(points, 5));
        expect([a, b]).toEqual([
            [0, 0, 0],
            [10, 0, 10],
        ]);
        expect(gap?.every(Number.isNaN)).toBe(true);
        expect([c, d]).toEqual([
            [20, 0, 0],
            [30, 0, 10],
        ]);
        // run over with connectGaps
        expect(
            vertices(traceDashPath(points, 5, { connectGaps: true })).map(
                ([, , along]) => along,
            ),
        ).toEqual([0, 10, 20, 30]);
    });

    it("flattens a curve into short pieces, its length along it", () => {
        const points = Float32Array.of(0, 0, 50, 40, 100, 0, 150, 40);
        const path = vertices(traceDashPath(points, 4, { curve: "monotone" }));
        expect(path.length).toBeGreaterThan(40);
        for (let i = 1; i < path.length; i++) {
            const [x0, y0, a0] = path[i - 1] as number[];
            const [x1, y1, a1] = path[i] as number[];
            const step = Math.hypot(
                (x1 as number) - (x0 as number),
                (y1 as number) - (y0 as number),
            );
            expect(step).toBeLessThanOrEqual(2.5);
            expect((a1 as number) - (a0 as number)).toBeCloseTo(step, 3);
        }
        // it passes through every point
        expect(path.at(-1)?.slice(0, 2)).toEqual([150, 40]);
    });
});
