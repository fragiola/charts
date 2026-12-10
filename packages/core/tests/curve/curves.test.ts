import { describe, expect, it } from "vitest";
import { createPathData } from "../../src/curve/create-path-data.ts";
import { CURVES } from "../../src/curve/curve.ts";
import type { PathSink } from "../../src/curve/path-sink.ts";
import { traceArea } from "../../src/curve/trace-area.ts";
import { traceLine } from "../../src/curve/trace-line.ts";
import { areaPath } from "../../src/geometry/area-path.ts";
import { linePath } from "../../src/geometry/line-path.ts";

const points = (...values: number[]) => new Float32Array(values);
const GAP = Number.NaN;

/** A sink that keeps every piece as numbers: `[kind, ...coordinates]`. */
function recorder() {
    const pieces: (string | number)[][] = [];
    const sink: PathSink = {
        moveTo: (x, y) => pieces.push(["M", x, y]),
        lineTo: (x, y) => pieces.push(["L", x, y]),
        bezierCurveTo: (...c) => pieces.push(["C", ...c]),
        closePath: () => pieces.push(["Z"]),
    };
    return { sink, pieces };
}

describe("the step curves", () => {
    const line = points(0, 10, 10, 20, 30, 0);

    it("step-after holds a value until the next point", () => {
        expect(linePath(line, 3, { curve: "step-after" })).toBe(
            "M0,10L10,10L10,20L30,20L30,0",
        );
    });

    it("step-before takes the next value at once", () => {
        expect(linePath(line, 3, { curve: "step-before" })).toBe(
            "M0,10L0,20L10,20L10,0L30,0",
        );
    });

    it("step-middle changes halfway between two points", () => {
        expect(linePath(line, 3, { curve: "step-middle" })).toBe(
            "M0,10L5,10L5,20L10,20L20,20L20,0L30,0",
        );
    });

    it("a single point is a move and nothing else, on every curve", () => {
        for (const curve of CURVES) {
            expect(linePath(points(4, 5), 1, { curve })).toBe("M4,5");
        }
    });

    it("no points: an empty path, on every curve", () => {
        for (const curve of CURVES) {
            expect(linePath(points(), 0, { curve })).toBe("");
            expect(areaPath(points(), 0, 10, { curve })).toBe("");
        }
    });
});

describe("the monotone curve", () => {
    /** The curve's pieces through `values` at x = 0, 10, 20, ... */
    const trace = (values: readonly number[], step = 10) => {
        const { sink, pieces } = recorder();
        const flat = new Float32Array(values.length * 2);
        values.forEach((value, i) => {
            flat[i * 2] = i * step;
            flat[i * 2 + 1] = value;
        });
        traceLine(sink, flat, values.length, { curve: "monotone" });
        return pieces;
    };
    /** A cubic Bézier's value at t. */
    const bezier = (a: number, b: number, c: number, d: number, t: number) => {
        const u = 1 - t;
        return (
            u * u * u * a +
            3 * u * u * t * b +
            3 * u * t * t * c +
            t * t * t * d
        );
    };

    it("passes through every point", () => {
        const values = [5, 80, 20, 20, 60, 0];
        const pieces = trace(values);
        expect(pieces[0]).toEqual(["M", 0, 5]);
        const ends = pieces.slice(1).map((piece) => piece.slice(-2));
        expect(ends).toEqual(
            values.slice(1).map((value, i) => [(i + 1) * 10, value]),
        );
    });

    it("never leaves the range of the two points it joins (no overshoot), and x never turns back", () => {
        const series = [
            [0, 0, 100, 100, 0, 0],
            [0, 1, 100, 101, 102, 0],
            [50, 50, 50, 0, 100, 100, 99, 100],
            [0, 1000, 1, 999, 2, 998],
            [3, 3, 3, 3],
            [0, 1e-6, 1e6, 1e6 + 1e-6],
        ];
        for (const values of series) {
            const pieces = trace(values, -7);
            let x0 = pieces[0]?.[1] as number;
            let y0 = pieces[0]?.[2] as number;
            for (const piece of pieces.slice(1)) {
                expect(piece[0]).toBe("C");
                const [, c1x, c1y, c2x, c2y, x1, y1] = piece as [
                    string,
                    number,
                    number,
                    number,
                    number,
                    number,
                    number,
                ];
                const low = Math.min(y0, y1);
                const high = Math.max(y0, y1);
                const slack = (high - low) * 1e-6 + 1e-9;
                let lastX = x0;
                for (let k = 1; k <= 50; k++) {
                    const t = k / 50;
                    const y = bezier(y0, c1y, c2y, y1, t);
                    const x = bezier(x0, c1x, c2x, x1, t);
                    expect(y).toBeGreaterThanOrEqual(low - slack);
                    expect(y).toBeLessThanOrEqual(high + slack);
                    // x runs one way (here: leftwards, the step is negative)
                    expect(x).toBeLessThanOrEqual(lastX + 1e-9);
                    lastX = x;
                }
                x0 = x1;
                y0 = y1;
            }
        }
    });

    it("is flat at a local extreme and across equal values", () => {
        const pieces = trace([0, 10, 0]);
        // the tangent at the peak is zero: both control points beside it are at its height
        expect(pieces[1]?.[4]).toBe(10);
        expect(pieces[2]?.[2]).toBe(10);
        for (const piece of trace([7, 7, 7]).slice(1)) {
            expect([piece[2], piece[4], piece[6]]).toEqual([7, 7, 7]);
        }
    });

    it("two points are a straight line", () => {
        expect(linePath(points(0, 0, 10, 10), 2, { curve: "monotone" })).toBe(
            "M0,0L10,10",
        );
    });

    it("a straight run of points stays straight", () => {
        const pieces = trace([0, 10, 20, 30]);
        for (const piece of pieces.slice(1)) {
            const [, c1x, c1y, c2x, c2y] = piece as number[];
            expect(c1y).toBeCloseTo(c1x as number);
            expect(c2y).toBeCloseTo(c2x as number);
        }
    });

    it("duplicate x: a vertical piece, never NaN", () => {
        const path = linePath(points(0, 0, 10, 5, 10, 20, 20, 30), 4, {
            curve: "monotone",
        });
        expect(path).not.toContain("NaN");
        expect(path).toContain("L10,20");
    });

    it("is the same curve drawn backwards", () => {
        const forward = trace([0, 30, 10, 50]);
        const { sink, pieces } = recorder();
        traceLine(sink, points(30, 50, 20, 10, 10, 30, 0, 0), 4, {
            curve: "monotone",
        });
        // the backward piece i is the forward piece (last - i) with its control points swapped
        const last = forward.length - 1;
        pieces.slice(1).forEach((piece, i) => {
            const mirror = forward[last - i] as number[];
            expect(piece[1]).toBeCloseTo(mirror[3] as number);
            expect(piece[2]).toBeCloseTo(mirror[4] as number);
            expect(piece[3]).toBeCloseTo(mirror[1] as number);
            expect(piece[4]).toBeCloseTo(mirror[2] as number);
        });
    });
});

describe("gaps", () => {
    const gapped = points(0, 0, 10, 10, 20, GAP, 30, 30, 40, 40);

    it("a gap breaks the line on every curve", () => {
        for (const curve of CURVES) {
            const path = linePath(gapped, 5, { curve });
            expect(path.match(/M/g)).toHaveLength(2);
            expect(path).not.toContain("NaN");
        }
    });

    it("connectGaps runs over the gap: one line through the points beside it", () => {
        expect(linePath(gapped, 5, { connectGaps: true })).toBe(
            "M0,0L10,10L30,30L40,40",
        );
        expect(
            linePath(gapped, 5, { connectGaps: true, curve: "step-after" }),
        ).toBe("M0,0L10,0L10,10L30,10L30,30L40,30L40,40");
        for (const curve of CURVES) {
            expect(
                linePath(gapped, 5, { curve, connectGaps: true }).match(/M/g),
            ).toHaveLength(1);
        }
    });

    it("leading, trailing and repeated gaps draw nothing of their own", () => {
        const edges = points(0, GAP, 10, 10, 20, GAP, 30, GAP, 40, 40, 50, GAP);
        expect(linePath(edges, 6)).toBe("M10,10M40,40");
        expect(linePath(edges, 6, { connectGaps: true })).toBe("M10,10L40,40");
        expect(linePath(points(0, GAP, 10, GAP), 2)).toBe("");
    });
});

describe("areas", () => {
    it("a flat base: one closed shape per run, the top following the curve", () => {
        const top = points(0, 10, 10, 20, 20, GAP, 30, 5, 40, 15);
        expect(areaPath(top, 5, 50, { curve: "step-after" })).toBe(
            "M0,50L0,10L10,10L10,20L10,50ZM30,50L30,5L40,5L40,15L40,50Z",
        );
        expect(areaPath(top, 5, 50, { connectGaps: true })).toBe(
            "M0,50L0,10L10,20L30,5L40,15L40,50Z",
        );
    });

    it("a stacked area: the top forwards, the layer below backwards", () => {
        const top = points(0, 10, 10, 20, 20, 30);
        const base = { points: points(0, 40, 10, 45, 20, 50), length: 3 };
        expect(areaPath(top, 3, base)).toBe(
            "M0,10L10,20L20,30L20,50L10,45L0,40Z",
        );
    });

    it("a stacked area's steps are the same steps on both edges", () => {
        const top = points(0, 10, 10, 20);
        const base = { points: points(0, 40, 10, 50), length: 2 };
        // step-after forwards (10 held to x = 10), and the base's own step-after read backwards
        expect(areaPath(top, 2, base, { curve: "step-after" })).toBe(
            "M0,10L10,10L10,20L10,50L10,40L0,40Z",
        );
    });

    it("a stacked area with a gap: a shape per run, matched run by run even when the edges have other points", () => {
        const top = points(0, 10, 10, 20, 20, GAP, 30, 30, 40, 10);
        const base = {
            // the base was sampled on its own: three points in its first run
            points: points(0, 40, 5, 42, 10, 44, 20, GAP, 30, 50, 40, 40),
            length: 6,
        };
        expect(areaPath(top, 5, base)).toBe(
            "M0,10L10,20L10,44L5,42L0,40ZM30,30L40,10L40,40L30,50Z",
        );
    });

    it("a range whose base breaks where its top does not (each edge sampled on its own): a shape per stretch both edges have", () => {
        // the top runs over 0..40; the base misses 20 (its own sampling: other points)
        const top = points(0, 10, 10, 12, 20, 14, 30, 16, 40, 18);
        const base = {
            points: points(
                0,
                40,
                5,
                41,
                10,
                42,
                20,
                GAP,
                30,
                44,
                35,
                45,
                40,
                46,
            ),
            length: 7,
        };
        expect(areaPath(top, 5, base)).toBe(
            "M0,10L10,12L10,42L5,41L0,40ZM30,16L40,18L40,46L35,45L30,44Z",
        );
        // and a top that breaks where its base does not: the same stretches
        const broken = points(0, 10, 5, 11, 10, 12, 20, GAP, 30, 16, 40, 18);
        const whole = {
            points: points(0, 40, 10, 42, 20, 43, 30, 44, 40, 46),
            length: 5,
        };
        expect(areaPath(broken, 6, whole)).toBe(
            "M0,10L5,11L10,12L10,42L0,40ZM30,16L40,18L40,46L30,44Z",
        );
    });

    it("a range's missing base breaks its fill even with connectGaps; the top's own gap is run over", () => {
        const top = points(0, 10, 10, 20, 20, 30, 30, GAP, 40, 50);
        const base = {
            points: points(0, 60, 10, GAP, 20, 70, 30, 75, 40, 80),
            length: 5,
        };
        expect(areaPath(top, 5, base, { connectGaps: true })).toBe(
            "M0,10L0,60ZM20,30L40,50L40,80L20,70Z",
        );
    });

    it("traces a canvas the same pieces as the path data", () => {
        const top = points(0, 10, 10, 20, 20, 5, 30, 30);
        const base = {
            points: points(0, 40, 10, 45, 20, 41, 30, 50),
            length: 4,
        };
        for (const curve of CURVES) {
            const { sink, pieces } = recorder();
            traceArea(sink, top, 4, base, { curve });
            const path = createPathData();
            for (const [kind, ...c] of pieces) {
                const [a, b, c2, d, e, f] = c as number[];
                if (kind === "M") path.moveTo(a as number, b as number);
                else if (kind === "L") path.lineTo(a as number, b as number);
                else if (kind === "Z") path.closePath();
                else
                    path.bezierCurveTo(
                        a as number,
                        b as number,
                        c2 as number,
                        d as number,
                        e as number,
                        f as number,
                    );
            }
            expect(path.toString()).toBe(areaPath(top, 4, base, { curve }));
        }
    });
});
