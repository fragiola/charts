import type { Curve } from "./curve.ts";
import { createCurveStream } from "./curve-stream.ts";
import type { PathSink } from "./path-sink.ts";
import { swapSink } from "./swap-sink.ts";

export interface TraceOptions {
    /** default `"linear"` */
    readonly curve?: Curve;
    /** run over the missing points instead of breaking at them (default false) */
    readonly connectGaps?: boolean;
    /**
     * the dimension the points run along (default `"x"`); `"y"`: a horizontal line or area's,
     * whose steps and monotone curve follow y
     */
    readonly along?: "x" | "y";
}

/**
 * Traces the line through `length` interleaved points (`[x0, y0, x1, y1, ...]`) into a path: a
 * missing point (`NaN`) ends a run, or is run over with `connectGaps`. The points are in order
 * along `options.along`.
 */
export function traceLine(
    sink: PathSink,
    points: ArrayLike<number>,
    length: number,
    options: TraceOptions = {},
): void {
    const swapped = options.along === "y";
    const stream = createCurveStream(
        swapped ? swapSink(sink) : sink,
        options.curve ?? "linear",
    );
    const connect = options.connectGaps ?? false;
    let drawing = false;
    for (let i = 0; i < length; i++) {
        const x = points[i * 2] as number;
        const y = points[i * 2 + 1] as number;
        if (Number.isNaN(x) || Number.isNaN(y)) {
            if (drawing && !connect) {
                stream.end();
                drawing = false;
            }
            continue;
        }
        if (!drawing) {
            stream.begin(false);
            drawing = true;
        }
        if (swapped) stream.point(y, x);
        else stream.point(x, y);
    }
    if (drawing) stream.end();
}
