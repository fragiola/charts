// The brush body as a slider, for the brush part of every adapter (Epic #43: moved from
// packages/react's `Chart.Brush`).
import type { ChartBrushRange } from "./brush-view.ts";

/** A focusable brush body's slider: its orientation and its value with its ends. */
export interface BrushSlider {
    readonly orientation: "horizontal" | "vertical";
    /** the drawn range's lower end */
    readonly now: number;
    /** from the extent's start */
    readonly min: number;
    /**
     * to as far as the range, as wide as it is, fits in the extent (on a log axis the range
     * keeps its ends' ratio, not their difference)
     */
    readonly max: number;
}

/**
 * The slider of a brush body over its first drawn range, with the range's axis' whole extent
 * (or none known: the range's own ends) and whether that axis is a log axis.
 */
export function brushSlider(
    range: ChartBrushRange,
    extent: readonly [number, number] | undefined,
    log: boolean,
): BrushSlider {
    const [start, end] = range.range;
    const low = extent ? Math.min(extent[0], extent[1]) : start;
    const high = extent ? Math.max(extent[0], extent[1]) : end;
    // the lower end where the range, as wide as it is, touches the extent's end
    const last =
        log && start > 0 && end > 0
            ? high * (start / end)
            : high - (end - start);
    return {
        orientation: range.dimension === "x" ? "horizontal" : "vertical",
        now: start,
        min: Math.min(low, start),
        max: Math.max(last, start),
    };
}
