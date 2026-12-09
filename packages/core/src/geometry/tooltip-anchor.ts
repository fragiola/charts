// What a tooltip is anchored on and which values it shows, for the tooltip part of every adapter
// (Epic #43: moved from packages/react's `Chart.Tooltip`).
import type { Hover, HoverTarget, SeriesView } from "../engine/engine-types.ts";
import type { ChartTypes } from "../model/chart-types.ts";

/**
 * The anchor of a tooltip: with `scope: "point"`, the point; with `"axis"` (every series at a
 * place), the place along the axis the series are laid on, and the pointer across it.
 */
export function tooltipAnchor(
    scope: "point" | "axis",
    hover: Hover,
    target: HoverTarget,
    series: SeriesView | undefined,
): { readonly x: number; readonly y: number } {
    if (scope === "point") return { x: target.px, y: target.py };
    const horizontal =
        series?.kind === "bar" && series.orientation === "horizontal";
    return horizontal
        ? { x: hover.x, y: target.py }
        : { x: target.px, y: hover.y };
}

/** A point's two values as its series reads them, each with its axis. */
export interface PointValues<T extends ChartTypes = ChartTypes> {
    /** the axis the series is laid along (a horizontal bar's: its y axis), and the place on it */
    readonly alongAxisId: T["axisId"] | undefined;
    /** a bar's place is its category's band: its index */
    readonly along: number;
    /** the axis the series measures on, and the value */
    readonly valueAxisId: T["axisId"] | undefined;
    readonly value: number;
}

/** A point's place along its series' axis and its measured value. */
export function pointValues<T extends ChartTypes = ChartTypes>(
    point: HoverTarget<T>,
    series: SeriesView<T> | undefined,
): PointValues<T> {
    const horizontal =
        series?.kind === "bar" && series.orientation === "horizontal";
    return {
        alongAxisId: horizontal ? series?.yAxisId : series?.xAxisId,
        along: series?.kind === "bar" ? point.index : point.x,
        valueAxisId: horizontal ? series?.xAxisId : series?.yAxisId,
        value: horizontal ? point.x : point.y,
    };
}
