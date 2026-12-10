import type { PathSink } from "./path-sink.ts";

/**
 * A sink that writes into `sink` with every point's x and y swapped: a curve traced along y (a
 * horizontal line's points fed as `(y, x)`) comes out in place, its steps and its monotone
 * tangents following y.
 */
export function swapSink(sink: PathSink): PathSink {
    return {
        moveTo: (x, y) => sink.moveTo(y, x),
        lineTo: (x, y) => sink.lineTo(y, x),
        bezierCurveTo: (c1x, c1y, c2x, c2y, x, y) =>
            sink.bezierCurveTo(c1y, c1x, c2y, c2x, y, x),
        closePath: () => sink.closePath(),
    };
}
