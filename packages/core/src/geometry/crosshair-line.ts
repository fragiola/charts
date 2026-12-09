// Where a crosshair line is, for the crosshair part of every adapter (Epic #43: moved from
// packages/react's `Chart.CrosshairLine`).
import type { AxisView, Hover, PlotRect } from "../engine/engine-types.ts";

/** A crosshair line: its pixel and its value on its axis, and its ends. */
export interface CrosshairLine {
    /** the line's pixel along its dimension */
    readonly position: number;
    /** the value at the line on its axis (a band axis: the band's index); undefined without one */
    readonly value: number | undefined;
    readonly x1: number;
    readonly x2: number;
    readonly y1: number;
    readonly y2: number;
}

/**
 * The line across the plot at the hover, along `dimension` (an `x` line is vertical): through
 * the point under the pointer when `snap` and there is one, on the middle of the band on a band
 * axis when `snap`, else at the pointer.
 */
export function crosshairLine(
    hover: Hover,
    plot: PlotRect,
    dimension: "x" | "y",
    axis: AxisView | undefined,
    snap: boolean,
): CrosshairLine {
    const pointer = dimension === "x" ? hover.x : hover.y;
    const target =
        snap && hover.target
            ? dimension === "x"
                ? hover.target.px
                : hover.target.py
            : undefined;
    let position = target ?? pointer;
    let value: number | undefined;
    if (axis?.scale.kind === "band") {
        const index = Math.floor(axis.scale.invert(pointer));
        // on a band axis the place is a band: the line stands on its middle
        position =
            target ??
            (snap
                ? axis.scale.position(index) + axis.scale.bandwidth / 2
                : pointer);
        value = index;
    } else if (axis) {
        value = axis.scale.invert(position);
    }
    return dimension === "x"
        ? {
              position,
              value,
              x1: position,
              x2: position,
              y1: plot.y,
              y2: plot.y + plot.height,
          }
        : {
              position,
              value,
              x1: plot.x,
              x2: plot.x + plot.width,
              y1: position,
              y2: position,
          };
}
