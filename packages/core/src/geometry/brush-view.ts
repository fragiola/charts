// The brush as drawn, for the brush parts of every adapter (Epic #43: moved from
// packages/react's `useChartBrush`).
import { axisPixel } from "../engine/axis-pixel.ts";
import type { ChartView, PlotRect } from "../engine/engine-types.ts";
import type { Brush, ChartTypes } from "../model/chart-types.ts";

/** A drawn range of the brush: its axis, and its two ends in pixels along the axis' dimension. */
export interface ChartBrushRange<T extends ChartTypes = ChartTypes> {
    readonly axisId: T["axisId"];
    readonly dimension: "x" | "y";
    /** the range in the axis' units (a band axis: band places), ascending */
    readonly range: readonly [number, number];
    /**
     * the pixel of the range's lower value, and of its higher one (outside the plot when the
     * range runs past a zoomed view)
     */
    readonly start: number;
    readonly end: number;
}

/**
 * The brush as drawn: the region's rectangle, inside the plot (a range that runs past a zoomed
 * view is cut at the plot's edge), and the range drawn per dimension.
 */
export interface ChartBrushView<T extends ChartTypes = ChartTypes> {
    readonly brush: Brush<T>;
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
    /**
     * the ranges that give the rectangle its sides: the first on an x axis, the first on a y
     * axis (a dimension without one spans the plot)
     */
    readonly ranges: readonly ChartBrushRange<T>[];
}

const clamp = (value: number, low: number, high: number) =>
    Math.min(high, Math.max(low, value));

/**
 * The brushed region's rectangle for a brush in a view, or null when no range can be drawn (no
 * brush, or no range on an axis of the view).
 */
export function brushView<T extends ChartTypes = ChartTypes>(
    brush: Brush<T> | null,
    plot: PlotRect,
    axisBy: ChartView<T>["axisBy"],
): ChartBrushView<T> | null {
    if (!brush) return null;
    let { x, y, width, height } = plot;
    const ranges: ChartBrushRange<T>[] = [];
    const done = { x: false, y: false };
    for (const { axisId, range } of brush.ranges) {
        const axis = Object.hasOwn(axisBy, axisId) ? axisBy[axisId] : undefined;
        if (!axis || done[axis.dimension]) continue;
        const start = axisPixel(axis, range[0]);
        const end = axisPixel(axis, range[1]);
        if (!Number.isFinite(start) || !Number.isFinite(end)) continue;
        done[axis.dimension] = true;
        ranges.push({
            axisId,
            dimension: axis.dimension,
            range: [range[0], range[1]],
            start,
            end,
        });
        // the rectangle is cut at the plot's edges: a range may run past a zoomed view
        if (axis.dimension === "x") {
            x = clamp(Math.min(start, end), plot.x, plot.x + plot.width);
            width =
                clamp(Math.max(start, end), plot.x, plot.x + plot.width) - x;
        } else {
            y = clamp(Math.min(start, end), plot.y, plot.y + plot.height);
            height =
                clamp(Math.max(start, end), plot.y, plot.y + plot.height) - y;
        }
    }
    return ranges.length > 0 ? { brush, x, y, width, height, ranges } : null;
}

/** Whether two drawn brushes are the same: the same brush at the same rectangle. */
export function sameBrushView(
    a: ChartBrushView | null,
    b: ChartBrushView | null,
): boolean {
    return (
        a === b ||
        (a !== null &&
            b !== null &&
            a.brush === b.brush &&
            a.x === b.x &&
            a.y === b.y &&
            a.width === b.width &&
            a.height === b.height)
    );
}
