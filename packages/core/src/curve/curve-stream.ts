// A curve as a stream: the points of one run go in one by one, the path calls come out. Steps
// are two straight pieces per point. The monotone curve is a cubic Hermite spline whose tangents
// follow Steffen's method (M. Steffen, "A simple method for monotonic interpolation in one
// dimension", Astronomy and Astrophysics 239, 1990), written from the paper: between two points
// the curve never leaves their range (no overshoot), and it is smooth where the data is.
import type { Curve } from "./curve.ts";
import type { PathSink } from "./path-sink.ts";

/** One run of points being traced. */
export interface CurveStream {
    /** starts a run: its first point is a `moveTo`, or a `lineTo` when it joins the path so far */
    begin(join: boolean): void;
    point(x: number, y: number): void;
    end(): void;
}

/**
 * The same curve drawn from its last point to its first: a step that changes at the next point
 * is, backwards, one that changes at the point before.
 */
export function reverseCurve(curve: Curve): Curve {
    return curve === "step-before"
        ? "step-after"
        : curve === "step-after"
          ? "step-before"
          : curve;
}

/**
 * The tangent at the middle one of three points (Steffen): the slope of the parabola through
 * them, limited to twice the gentler of the two slopes beside it, and zero at a local extreme.
 */
export function tangentAt(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    cx: number,
    cy: number,
): number {
    const h0 = bx - ax;
    const h1 = cx - bx;
    const s0 = (by - ay) / h0;
    const s1 = (cy - by) / h1;
    const p = (s0 * h1 + s1 * h0) / (h0 + h1);
    return (
        (Math.sign(s0) + Math.sign(s1)) *
            Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p)) || 0
    );
}

/** The tangent at an end of a run, from the segment's slope and the tangent at its other end. */
export function endTangent(
    ax: number,
    ay: number,
    bx: number,
    by: number,
    other: number,
): number {
    const h = bx - ax;
    return h === 0 ? other : (3 * ((by - ay) / h) - other) / 2;
}

/** A stream that traces `curve` into `sink`. */
export function createCurveStream(sink: PathSink, curve: Curve): CurveStream {
    let join = false;
    let count = 0;
    // the last two points, and the tangent at the first of them (monotone)
    let ax = 0;
    let ay = 0;
    let bx = 0;
    let by = 0;
    let ta = 0;

    const first = (x: number, y: number) => {
        if (join) sink.lineTo(x, y);
        else sink.moveTo(x, y);
    };
    const segment = (tb: number) => {
        const dx = (bx - ax) / 3;
        if (dx === 0) sink.lineTo(bx, by);
        else {
            sink.bezierCurveTo(
                ax + dx,
                ay + dx * ta,
                bx - dx,
                by - dx * tb,
                bx,
                by,
            );
        }
    };

    return {
        begin: (joined) => {
            join = joined;
            count = 0;
        },
        point: (x, y) => {
            count += 1;
            if (count === 1) {
                first(x, y);
            } else if (curve === "linear") {
                sink.lineTo(x, y);
            } else if (curve === "step-after") {
                sink.lineTo(x, by);
                sink.lineTo(x, y);
            } else if (curve === "step-before") {
                sink.lineTo(bx, y);
                sink.lineTo(x, y);
            } else if (curve === "step-middle") {
                const middle = (bx + x) / 2;
                sink.lineTo(middle, by);
                sink.lineTo(middle, y);
                sink.lineTo(x, y);
            } else if (count > 2) {
                // monotone: the segment before the last point, now that its far tangent is known
                const tb = tangentAt(ax, ay, bx, by, x, y);
                if (count === 3) ta = endTangent(ax, ay, bx, by, tb);
                segment(tb);
                ta = tb;
            }
            ax = bx;
            ay = by;
            bx = x;
            by = y;
        },
        end: () => {
            if (curve !== "monotone" || count < 2) return;
            if (count === 2) sink.lineTo(bx, by);
            else segment(endTangent(ax, ay, bx, by, ta));
        },
    };
}
