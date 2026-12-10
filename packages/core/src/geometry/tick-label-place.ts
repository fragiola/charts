// Where a tick's label goes, for the tick label part of every adapter (Epic #43: moved from
// packages/react's `Chart.AxisTickLabel`).
import { type AxisEdge, axisOutward } from "./axis-edge.ts";
import type { Direction } from "./inline-range.ts";

/** A tick label's place, from its tick (the tick's `g` is at `0, 0`). */
export interface TickLabelPlace {
    /** its position: `offset` pixels away from the plot */
    readonly x: number;
    readonly y: number;
    /**
     * anchored on the tick: centred under a bottom axis and over a top one, ending at a start
     * axis and starting at an end one (towards the plot's side of the text, in either direction)
     */
    readonly textAnchor: "start" | "middle" | "end";
    readonly dominantBaseline: "hanging" | "auto" | "middle";
    /**
     * where the first of several lines starts, in `em` (`dy`), so the lines stay beside the
     * edge: under a bottom axis they run down from it, over a top one up to it, beside a start or
     * an end one around its middle
     */
    readonly firstLine: number;
    /** the distance between two lines, in `em` */
    readonly lineHeight: number;
}

/** the distance between two lines of a label, in the label's own font size */
const LINE = 1.2;

/** What places a tick's label. */
export interface TickLabelOptions {
    /** the axis' dimension: an x axis' labels are centred on their ticks */
    readonly dimension: "x" | "y";
    readonly edge: AxisEdge;
    readonly direction: Direction;
    /** its distance from the axis' edge, away from the plot, in pixels */
    readonly offset: number;
    /** how many lines it has */
    readonly lines: number;
}

/** The place of a tick's label, `offset` pixels from its axis' edge. */
export function tickLabelPlace(options: TickLabelOptions): TickLabelPlace {
    const { dimension, edge, direction, offset, lines } = options;
    const [x, y] = axisOutward(edge, direction);
    const count = Math.max(1, lines);
    return {
        x: x * offset,
        y: y * offset,
        textAnchor:
            dimension === "x" ? "middle" : edge === "start" ? "end" : "start",
        dominantBaseline:
            edge === "bottom" ? "hanging" : edge === "top" ? "auto" : "middle",
        firstLine:
            edge === "top"
                ? -(count - 1) * LINE
                : edge === "bottom"
                  ? 0
                  : (-(count - 1) * LINE) / 2,
        lineHeight: LINE,
    };
}
