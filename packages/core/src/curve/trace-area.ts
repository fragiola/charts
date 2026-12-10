import { createCurveStream, reverseCurve } from "./curve-stream.ts";
import type { PathSink } from "./path-sink.ts";
import { swapSink } from "./swap-sink.ts";
import type { TraceOptions } from "./trace-line.ts";

/**
 * An area's lower edge: a pixel y (a flat base; along y: a pixel x), or points of its own (a
 * stacked area's, the top of the layer below, a range's base, a horizontal area's zero). Drawn
 * point for point (the same x at each point; along y, the same y), a point either edge misses is
 * a gap of the area; else its points have the same runs as the upper edge's, gap for gap, and may
 * be other points (each edge is downsampled on its own).
 */
export type AreaBase =
    | number
    | { readonly points: ArrayLike<number>; readonly length: number };

const missing = (points: ArrayLike<number>, i: number) =>
    Number.isNaN(points[i * 2] as number) ||
    Number.isNaN(points[i * 2 + 1] as number);

/**
 * Whether two edges are drawn point for point: as many points, at the same place along the
 * area (`at`: 0 for x, 1 for y).
 */
function pointForPoint(
    a: ArrayLike<number>,
    b: ArrayLike<number>,
    length: number,
    other: number,
    at: number,
): boolean {
    if (length !== other) return false;
    for (let i = 0; i < length; i++) {
        const x = a[i * 2 + at] as number;
        const y = b[i * 2 + at] as number;
        if (x !== y && !(Number.isNaN(x) && Number.isNaN(y))) return false;
    }
    return true;
}

/**
 * The runs of points between gaps, as `[first, last]` pairs (one run with `connect`). With
 * `other` (a lower edge drawn point for point), a point either edge misses is a gap of both, and
 * one only `other` misses breaks the run even with `connect`.
 */
function runsOf(
    points: ArrayLike<number>,
    length: number,
    connect: boolean,
    other?: ArrayLike<number>,
): number[] {
    const runs: number[] = [];
    let first = -1;
    let last = -1;
    for (let i = 0; i < length; i++) {
        const own = missing(points, i);
        if (own || (other !== undefined && missing(other, i))) {
            // `connect` runs over the top's own gaps, never over a point only the lower edge
            // misses (a range's missing base): that breaks the fill, as every painter draws it
            if (first >= 0 && (!connect || !own)) {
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
 * following the curve. Along y (`options.along`), the points are in order along y and a flat
 * base is a pixel x.
 */
export function traceArea(
    target: PathSink,
    points: ArrayLike<number>,
    length: number,
    base: AreaBase,
    options: TraceOptions = {},
): void {
    const curve = options.curve ?? "linear";
    const connect = options.connectGaps ?? false;
    // along y: traced as if along x, each point's x and y read the other way and swapped back
    const at = options.along === "y" ? 1 : 0;
    const sink = at === 1 ? swapSink(target) : target;
    // a lower edge drawn point for point (the same place at each point) shares its gaps with
    // the top: a range's point with no base is a gap of the area
    const shared =
        typeof base !== "number" &&
        pointForPoint(points, base.points, length, base.length, at)
            ? base.points
            : undefined;
    const top = createCurveStream(sink, curve);
    const feed = (
        stream: typeof top,
        from: ArrayLike<number>,
        first: number,
        last: number,
        /** the other edge, drawn point for point: a point it misses is skipped too */
        shared?: ArrayLike<number>,
    ) => {
        const step = first <= last ? 1 : -1;
        for (let i = first; i !== last + step; i += step) {
            if (
                !missing(from, i) &&
                (shared === undefined || !missing(shared, i))
            ) {
                stream.point(
                    from[i * 2 + at] as number,
                    from[i * 2 + 1 - at] as number,
                );
            }
        }
        stream.end();
    };
    const runs = runsOf(points, length, connect);
    if (typeof base === "number") {
        for (let r = 0; r < runs.length; r += 2) {
            const first = runs[r] as number;
            const last = runs[r + 1] as number;
            sink.moveTo(points[first * 2 + at] as number, base);
            top.begin(true);
            feed(top, points, first, last);
            sink.lineTo(points[last * 2 + at] as number, base);
            sink.closePath();
        }
        return;
    }
    if (shared !== undefined) {
        const both = runsOf(points, length, connect, shared);
        const bottom = createCurveStream(sink, reverseCurve(curve));
        for (let r = 0; r < both.length; r += 2) {
            const first = both[r] as number;
            const last = both[r + 1] as number;
            top.begin(false);
            feed(top, points, first, last, base.points);
            bottom.begin(true);
            feed(bottom, base.points, last, first, points);
            sink.closePath();
        }
        return;
    }
    // edges downsampled on their own: a top run and a base run make one shape over the stretch
    // along the area they share (a stacked area's runs are its layer below's, so each pairs with
    // its own; a range's base may break where its top does not, and the other way round)
    const bottom = createCurveStream(sink, reverseCurve(curve));
    const baseRuns = runsOf(base.points, base.length, connect);
    const place = (from: ArrayLike<number>, i: number) =>
        from[i * 2 + at] as number;
    // the way the places run with the index (a reversed axis: down)
    const way =
        runs.length > 0 &&
        place(points, runs[runs.length - 1] as number) <
            place(points, runs[0] as number)
            ? -1
            : 1;
    // the points of a run in the stretch from `low` to `high` along the area
    const feedWithin = (
        stream: typeof top,
        from: ArrayLike<number>,
        first: number,
        last: number,
        low: number,
        high: number,
    ) => {
        const step = first <= last ? 1 : -1;
        for (let i = first; i !== last + step; i += step) {
            const along = place(from, i) * way;
            if (missing(from, i) || along < low || along > high) continue;
            stream.point(
                from[i * 2 + at] as number,
                from[i * 2 + 1 - at] as number,
            );
        }
        stream.end();
    };
    let b = 0;
    for (let r = 0; r < runs.length; r += 2) {
        const topFrom = place(points, runs[r] as number) * way;
        const topTo = place(points, runs[r + 1] as number) * way;
        // the base runs that end before this top run starts are behind every later one too
        while (
            b < baseRuns.length &&
            place(base.points, baseRuns[b + 1] as number) * way < topFrom
        ) {
            b += 2;
        }
        for (let k = b; k < baseRuns.length; k += 2) {
            const baseFrom = place(base.points, baseRuns[k] as number) * way;
            if (baseFrom > topTo) break;
            const baseTo = place(base.points, baseRuns[k + 1] as number) * way;
            const low = Math.max(topFrom, baseFrom);
            const high = Math.min(topTo, baseTo);
            if (low > high) continue;
            top.begin(false);
            feedWithin(
                top,
                points,
                runs[r] as number,
                runs[r + 1] as number,
                low,
                high,
            );
            bottom.begin(true);
            feedWithin(
                bottom,
                base.points,
                baseRuns[k + 1] as number,
                baseRuns[k] as number,
                low,
                high,
            );
            sink.closePath();
        }
    }
}
