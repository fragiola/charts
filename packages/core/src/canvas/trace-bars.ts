// A bar series traced on a 2D context from its buffers (rectangles in the space of its two axes:
// band places and values), through the view's transform: no rectangle object per bar and per zoom
// step, one path and one fill per series however many bars.
//
// Crisp at any device pixel ratio: each edge is snapped to the nearest device pixel (both edges of
// a bar by the same rule, so two bars that share an edge in the data share it on screen: a pile
// has no seam and no overlap), and a bar that has any extent is at least one device pixel. At
// volume (more bars than device pixels along the band axis), the bars that fall on the same pixel
// column and touch are traced as one rectangle, so the path is bounded by the plot's pixels.
import type { AxisTransform, ViewTransform } from "../coord/view-transform.ts";
import type { PlotRect } from "../engine/engine-types.ts";
import { columnAt, type MarkBuffers } from "../marks/mark-buffers.ts";

/** The part of a 2D context the bars are traced on. */
export interface BarsContext {
    rect(x: number, y: number, width: number, height: number): void;
    roundRect?(
        x: number,
        y: number,
        width: number,
        height: number,
        radii: number,
    ): void;
}

export interface TraceBarsOptions {
    /** device pixels per CSS pixel, on each axis (the canvas' backing store's) */
    readonly scaleX: number;
    readonly scaleY: number;
    /** bars wholly outside it are not traced (CSS pixels) */
    readonly clip?: PlotRect;
    /** the corners' radius in CSS pixels (default 0); a bar too small for it is square */
    readonly radius?: number;
}

/** A bar's two edges on one axis, as device pixels: snapped, at least one pixel when it has any extent. */
function snap(
    axis: AxisTransform,
    start: number,
    extent: number,
    scale: number,
    out: Float64Array,
    at: number,
): void {
    const a = axis.map(start) * scale;
    const b = axis.map(start + extent) * scale;
    let low = Math.round(Math.min(a, b));
    let high = Math.round(Math.max(a, b));
    if (high === low && a !== b) {
        // under half a pixel: the pixel its middle is in
        low = Math.floor((a + b) / 2);
        high = low + 1;
    }
    out[at] = low;
    out[at + 1] = high;
}

/**
 * Traces the buffers' rectangles through `transform` on the context's current path, in CSS pixels
 * (the caller begins the path and fills it). Returns how many rectangles the path took: at most
 * one per bar, fewer where bars share a pixel column.
 */
export function traceBars(
    context: BarsContext,
    buffers: MarkBuffers,
    transform: ViewTransform,
    options: TraceBarsOptions,
): number {
    const { scaleX, scaleY, clip } = options;
    const radius = options.radius ?? 0;
    // the clip in device pixels, a pixel wider than it is (a snapped edge may sit on it)
    const left = clip
        ? Math.floor(clip.x * scaleX) - 1
        : Number.NEGATIVE_INFINITY;
    const right = clip
        ? Math.ceil((clip.x + clip.width) * scaleX) + 1
        : Number.POSITIVE_INFINITY;
    const top = clip
        ? Math.floor(clip.y * scaleY) - 1
        : Number.NEGATIVE_INFINITY;
    const bottom = clip
        ? Math.ceil((clip.y + clip.height) * scaleY) + 1
        : Number.POSITIVE_INFINITY;
    // (whole numbers kept as floats: a deep zoom puts an edge past what 32 bits hold, and an
    // edge with no place stays NaN, which fails the clip's comparisons)
    const edges = new Float64Array(4);
    // the rectangle still growing (device pixels), and whether there is one
    let x0 = 0;
    let x1 = 0;
    let y0 = 0;
    let y1 = 0;
    let open = false;
    let traced = 0;
    const emit = () => {
        const width = (x1 - x0) / scaleX;
        const height = (y1 - y0) / scaleY;
        const r = Math.min(radius, width / 2, height / 2);
        if (r * scaleX >= 1 && context.roundRect) {
            context.roundRect(x0 / scaleX, y0 / scaleY, width, height, r);
        } else {
            context.rect(x0 / scaleX, y0 / scaleY, width, height);
        }
        traced++;
    };
    for (const run of buffers.runs) {
        if (run.kind !== "rect") continue;
        for (let i = 0; i < run.length; i++) {
            const width = columnAt(run.width, i);
            const height = columnAt(run.height, i);
            // a missing value, or no bar at all
            if (!(Math.abs(width) > 0 && Math.abs(height) > 0)) continue;
            snap(transform.x, columnAt(run.x, i), width, scaleX, edges, 0);
            snap(transform.y, columnAt(run.y, i), height, scaleY, edges, 2);
            const a0 = edges[0] as number;
            const a1 = edges[1] as number;
            const b0 = edges[2] as number;
            const b1 = edges[3] as number;
            if (!(a1 > left && a0 < right && b1 > top && b0 < bottom)) continue;
            if (open) {
                // one pixel thin, on the same pixels as the one before, and touching it: one bar
                if (
                    a0 === x0 &&
                    a1 === x1 &&
                    a1 - a0 === 1 &&
                    b0 <= y1 &&
                    b1 >= y0
                ) {
                    if (b0 < y0) y0 = b0;
                    if (b1 > y1) y1 = b1;
                    continue;
                }
                if (
                    b0 === y0 &&
                    b1 === y1 &&
                    b1 - b0 === 1 &&
                    a0 <= x1 &&
                    a1 >= x0
                ) {
                    if (a0 < x0) x0 = a0;
                    if (a1 > x1) x1 = a1;
                    continue;
                }
                emit();
            }
            x0 = a0;
            x1 = a1;
            y0 = b0;
            y1 = b1;
            open = true;
        }
    }
    if (open) emit();
    return traced;
}
