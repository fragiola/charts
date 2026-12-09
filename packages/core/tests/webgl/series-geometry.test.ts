// What the WebGL programs are given for a series: placed slots, made once per buffers.
import { describe, expect, it } from "vitest";
import { scaleTransform } from "../../src/coord/view-transform.ts";
import { createCurveStream } from "../../src/curve/curve-stream.ts";
import { createMarkBuffersBuilder } from "../../src/marks/create-mark-buffers-builder.ts";
import { seriesBuffers } from "../../src/marks/series-buffers.ts";
import { createLinearScale } from "../../src/scale/create-linear-scale.ts";
import { createLogScale } from "../../src/scale/create-log-scale.ts";
import { seriesGeometry } from "../../src/webgl/series-geometry.ts";

const linear = scaleTransform(
    createLinearScale({ domain: [0, 10], range: [0, 100] }),
    createLinearScale({ domain: [0, 10], range: [100, 0] }),
);
const NAN = Number.NaN;

const line = (
    y: number[],
    options: Parameters<typeof seriesBuffers>[3] = {},
    x = y.map((_, index) => index),
) =>
    seriesBuffers(
        "s",
        "line",
        { x: Float64Array.from(x), y: Float64Array.from(y) },
        options,
    );

describe("seriesGeometry", () => {
    it("takes a straight line's own columns, gaps and all", () => {
        const buffers = line([1, NAN, 3]);
        const run = buffers.runs[0];
        const geometry = seriesGeometry(buffers, linear);
        expect(geometry?.direct).toBe(true);
        expect(geometry?.kind).toBe("path");
        expect(run?.kind === "polyline" && geometry?.x).toBe(
            run?.kind === "polyline" && run.xs,
        );
    });

    it("drops the missing vertices of a line that runs over its gaps", () => {
        const geometry = seriesGeometry(
            line([1, NAN, 3, 4], { connectGaps: true }),
            linear,
        );
        expect(geometry?.direct).toBe(false);
        expect([...(geometry?.x ?? [])]).toEqual([0, 2, 3]);
        expect([...(geometry?.y ?? [])]).toEqual([1, 3, 4]);
    });

    it("adds a step's corners between two vertices that are both there", () => {
        const slots = (curve: "step-after" | "step-before" | "step-middle") => {
            const geometry = seriesGeometry(
                line([1, 2, NAN, 5, 7], { curve }),
                linear,
            );
            return Array.from({ length: geometry?.length ?? 0 }, (_, i) => [
                geometry?.x[i],
                geometry?.y[i],
            ]);
        };
        expect(slots("step-after")).toEqual([
            [0, 1],
            [1, 1],
            [1, 2],
            [2, NAN],
            [3, 5],
            [4, 5],
            [4, 7],
        ]);
        expect(slots("step-before")).toEqual([
            [0, 1],
            [0, 2],
            [1, 2],
            [2, NAN],
            [3, 5],
            [3, 7],
            [4, 7],
        ]);
        expect(slots("step-middle")).toEqual([
            [0, 1],
            [0.5, 1],
            [0.5, 2],
            [1, 2],
            [2, NAN],
            [3, 5],
            [3.5, 5],
            [3.5, 7],
            [4, 7],
        ]);
    });

    it("gives a monotone curve the tracer's own tangents, run by run", () => {
        const x = [0, 1, 3, 4, 5, 6, 8, 9];
        const y = [2, 5, 4, NAN, 1, 1.5, 7, 6];
        const geometry = seriesGeometry(
            line(y, { curve: "monotone" }, x),
            linear,
        );
        const slope = geometry?.slope;
        if (!slope) throw new Error("no tangents");
        // the tracer's curve, piece by piece: its control points give each end's derivative
        const pieces: { from: number; d0: number; d1: number }[] = [];
        let last = [0, 0];
        let at = -1;
        const stream = createCurveStream(
            {
                moveTo: (px, py) => {
                    last = [px, py];
                    at = x.indexOf(px);
                },
                lineTo: (px, py) => {
                    const slopeOf =
                        (py - (last[1] as number)) / (px - (last[0] as number));
                    pieces.push({ from: at, d0: slopeOf, d1: slopeOf });
                    last = [px, py];
                    at++;
                },
                bezierCurveTo: (c1x, c1y, c2x, c2y, px, py) => {
                    pieces.push({
                        from: at,
                        d0:
                            (c1y - (last[1] as number)) /
                            (c1x - (last[0] as number)),
                        d1: (py - c2y) / (px - c2x),
                    });
                    last = [px, py];
                    at++;
                },
                closePath: () => {},
            },
            "monotone",
        );
        for (const run of [
            [0, 1, 2],
            [4, 5, 6, 7],
        ]) {
            stream.begin(false);
            for (const i of run) stream.point(x[i] as number, y[i] as number);
            stream.end();
        }
        expect(pieces).toHaveLength(5);
        for (const piece of pieces) {
            expect(slope[piece.from]).toBeCloseTo(piece.d0, 5);
            expect(slope[piece.from + 1]).toBeCloseTo(piece.d1, 5);
        }
        expect(geometry?.maxDx).toBe(2);
        expect(geometry?.maxDy).toBe(5.5);
    });

    it("places a log axis' values as their logarithms, so the transform left is straight", () => {
        const log = scaleTransform(
            createLinearScale({ domain: [0, 10], range: [0, 100] }),
            createLogScale({ domain: [1, 1000], range: [100, 0] }),
        );
        const geometry = seriesGeometry(line([1, 10, 1000, -5]), log);
        expect(geometry?.direct).toBe(false);
        const placed = [...(geometry?.y ?? [])];
        expect(
            placed.slice(0, 3).map((v) => Math.round(v * 1e9) / 1e9),
        ).toEqual([0, 1, 3]);
        // no logarithm: a gap
        expect(placed[3]).toBeNaN();
    });

    it("gives a bar its two corners, and leaves out the bars with no value or no extent", () => {
        const builder = createMarkBuffersBuilder();
        builder.mark("s", 0, 0, 0, 0).rect(1, 0, 0.5, 4);
        builder.mark("s", 1, 0, 0, 0).rect(2, 0, 0.5, NAN);
        builder.mark("s", 2, 0, 0, 0).rect(3, 0, 0.5, 0);
        builder.mark("s", 3, 0, 0, 0).rect(4, 0, 0.5, -2);
        const geometry = seriesGeometry(builder.finish(), linear);
        expect(geometry?.kind).toBe("bars");
        expect([...(geometry?.x ?? [])]).toEqual([1, 1.5, 4, 4.5]);
        expect([...(geometry?.y ?? [])]).toEqual([0, 4, 0, -2]);
    });
});
