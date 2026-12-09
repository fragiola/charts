// SVG path data from projected points: `M` starts a run, `L` (or a curve's `C`) continues it,
// and a `NaN` point (a gap) ends it. Coordinates are rounded to 0.1 px (`createPathData`).
import { createPathData } from "../curve/create-path-data.ts";
import { type TraceOptions, traceLine } from "../curve/trace-line.ts";

/** The `d` of a line through `length` interleaved points; gaps break it unless connected. */
export function linePath(
    points: Float32Array,
    length: number,
    options?: TraceOptions,
): string {
    const path = createPathData();
    traceLine(path, points, length, options);
    return path.toString();
}
