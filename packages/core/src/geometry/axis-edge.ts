// Where an axis is drawn and which way its ticks point, for the axis parts of every adapter
// (Epic #43: moved from packages/react's axis hook and tick mark).
import type { PlotRect } from "../engine/engine-types.ts";
import type { Direction } from "./inline-range.ts";

/** The plot edge an axis is drawn on: logical for y (`start`, `end`), physical for x. */
export type AxisEdge = "top" | "bottom" | "start" | "end";

/** The pixel of a plot edge: a y for `top` and `bottom`, an x for `start` and `end` (mirrored in rtl). */
export function axisEdgePosition(
    plot: PlotRect,
    edge: AxisEdge,
    direction: Direction,
): number {
    switch (edge) {
        case "top":
            return plot.y;
        case "bottom":
            return plot.y + plot.height;
        case "start":
            return direction === "rtl" ? plot.x + plot.width : plot.x;
        case "end":
            return direction === "rtl" ? plot.x : plot.x + plot.width;
    }
}

/** The unit vector pointing away from the plot on an edge (mirrored in rtl). */
export function axisOutward(
    edge: AxisEdge,
    direction: Direction,
): readonly [number, number] {
    switch (edge) {
        case "top":
            return [0, -1];
        case "bottom":
            return [0, 1];
        case "start":
            return [direction === "rtl" ? 1 : -1, 0];
        case "end":
            return [direction === "rtl" ? -1 : 1, 0];
    }
}
