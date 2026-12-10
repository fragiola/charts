// Where a brush handle is, for the brush handle part of every adapter (Epic #43: moved from
// packages/react's `Chart.BrushHandle`).
import type { PlotRect } from "../engine/engine-types.ts";
import type { ChartBrushRange, ChartBrushView } from "./brush-view.ts";

/** A brush handle's place and value. */
export interface BrushHandlePlace {
    /** its end's value, in the axis' units */
    readonly value: number;
    /** its pixel along the axis' dimension: an end outside a zoomed view is at the plot's edge */
    readonly position: number;
    /** its end is outside the zoomed view */
    readonly outside: boolean;
    /** its slider's ends: the axis' whole extent, holding the value (undefined: none known) */
    readonly min: number | undefined;
    readonly max: number | undefined;
    /** its rectangle: `size` thick along the axis, centred on the end, across the brush */
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

/** The place of the handle on one end of a drawn range. */
export function brushHandlePlace(options: {
    readonly view: ChartBrushView;
    readonly range: ChartBrushRange;
    readonly edge: "start" | "end";
    readonly plot: PlotRect;
    /** its thickness along the axis, in pixels */
    readonly size: number;
    /** the axis' whole extent, when known */
    readonly extent: readonly [number, number] | undefined;
}): BrushHandlePlace {
    const { view, range, edge, plot, size, extent } = options;
    const { dimension } = range;
    const pixel = edge === "start" ? range.start : range.end;
    const value = range.range[edge === "start" ? 0 : 1];
    // an end outside a zoomed view is drawn at the plot's edge: its tab stop stays on the plot
    const low = dimension === "x" ? plot.x : plot.y;
    const high = low + (dimension === "x" ? plot.width : plot.height);
    const position = Math.min(high, Math.max(low, pixel));
    const rect =
        dimension === "x"
            ? {
                  x: position - size / 2,
                  y: view.y,
                  width: size,
                  height: view.height,
              }
            : {
                  x: view.x,
                  y: position - size / 2,
                  width: view.width,
                  height: size,
              };
    return {
        value,
        position,
        outside: position !== pixel,
        min: extent && Math.min(extent[0], value),
        max: extent && Math.max(extent[1], value),
        ...rect,
    };
}
