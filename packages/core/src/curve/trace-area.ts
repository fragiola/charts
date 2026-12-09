import { createCurveStream, reverseCurve } from "./curve-stream.ts";
import type { PathSink } from "./path-sink.ts";
import type { TraceOptions } from "./trace-line.ts";

/**
 * An area's lower edge: a pixel y (a flat base), or points of its own (a stacked area's, the
 * top of the layer below). Its points have the same runs as the upper edge's, gap for gap, and
 * may be other points (each edge is downsampled on its own).
 */
export type AreaBase =
    | number
    | { readonly points: ArrayLike<number>; readonly length: number };

/** The runs of points between gaps, as `[first, last]` pairs (one run with `connect`). */
function runsOf(
    points: ArrayLike<number>,
    length: number,
    connect: boolean,
): number[] {
    const runs: number[] = [];
    let first = -1;
    let last = -1;
    for (let i = 0; i < length; i++) {
        if (
            Number.isNaN(points[i * 2] as number) ||
            Number.isNaN(points[i * 2 + 1] as number)
        ) {
            if (first >= 0 && !connect) {
                runs.push(first, last);
                first = -1;
            }
            continue;
        }
        if (first < 0) first = i;
        last = i;
    }
    if (first >= 0) runs.push(first, last);
    return runs;
}

/**
 * Traces the area between the line through `length` interleaved points and its base into a
 * path: one closed shape per run between gaps (or one in all with `connectGaps`), both edges
 * following the curve.
 */
export function traceArea(
    sink: PathSink,
    points: ArrayLike<number>,
    length: number,
    base: AreaBase,
    options: TraceOptions = {},
): void {
    const curve = options.curve ?? "linear";
    const connect = options.connectGaps ?? false;
    const top = createCurveStream(sink, curve);
    const feed = (
        stream: typeof top,
        from: ArrayLike<number>,
        first: number,
        last: number,
    ) => {
        const step = first <= last ? 1 : -1;
        for (let i = first; i !== last + step; i += step) {
            const x = from[i * 2] as number;
            const y = from[i * 2 + 1] as number;
            if (!Number.isNaN(x) && !Number.isNaN(y)) stream.point(x, y);
        }
        stream.end();
    };
    const runs = runsOf(points, length, connect);
    if (typeof base === "number") {
        for (let r = 0; r < runs.length; r += 2) {
            const first = runs[r] as number;
            const last = runs[r + 1] as number;
            sink.moveTo(points[first * 2] as number, base);
            top.begin(true);
            feed(top, points, first, last);
            sink.lineTo(points[last * 2] as number, base);
            sink.closePath();
        }
        return;
    }
    const bottom = createCurveStream(sink, reverseCurve(curve));
    const baseRuns = runsOf(base.points, base.length, connect);
    for (let r = 0; r < runs.length && r < baseRuns.length; r += 2) {
        top.begin(false);
        feed(top, points, runs[r] as number, runs[r + 1] as number);
        bottom.begin(true);
        feed(
            bottom,
            base.points,
            baseRuns[r + 1] as number,
            baseRuns[r] as number,
        );
        sink.closePath();
    }
}
