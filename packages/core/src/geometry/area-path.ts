import { createPathData } from "../curve/create-path-data.ts";
import { type AreaBase, traceArea } from "../curve/trace-area.ts";
import type { TraceOptions } from "../curve/trace-line.ts";

/**
 * The `d` of an area between the line through `length` interleaved points and its base (a pixel
 * y, or a stacked area's lower edge): one closed shape per run between gaps.
 */
export function areaPath(
    points: Float32Array,
    length: number,
    base: AreaBase,
    options?: TraceOptions,
): string {
    const path = createPathData();
    traceArea(path, points, length, base, options);
    return path.toString();
}
