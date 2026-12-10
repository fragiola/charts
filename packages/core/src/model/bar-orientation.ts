import type { AxisDescriptor, SeriesDescriptor } from "./chart-types.ts";

/**
 * Which way a bar grows (a rule stands, a line or an area runs): up and down from its band on x,
 * or sideways from its band on y (a horizontal line or area runs along y and measures on x).
 */
export type BarOrientation = "vertical" | "horizontal";

/**
 * A bar series' orientation: its own `orientation`, else horizontal when its y axis is a band
 * axis and its x axis is not (the axes swapped), else vertical.
 */
export function barOrientation(
    series: SeriesDescriptor,
    axes: readonly AxisDescriptor[],
): BarOrientation {
    if (series.orientation) return series.orientation;
    const scaleOf = (id: string) => axes.find((axis) => axis.id === id)?.scale;
    return scaleOf(series.yAxisId) === "band" &&
        scaleOf(series.xAxisId) !== "band"
        ? "horizontal"
        : "vertical";
}

/**
 * The way a series' marks stand: a bar's or a rule's orientation (`barOrientation`); a line's or
 * an area's own `orientation`, never inferred (`"vertical"`: it runs along x); a scatter runs
 * along x.
 */
export function seriesOrientation(
    series: SeriesDescriptor,
    axes: readonly AxisDescriptor[],
): BarOrientation {
    if (series.kind === "bar" || series.kind === "rule") {
        return barOrientation(series, axes);
    }
    return (series.kind === "line" || series.kind === "area") &&
        series.orientation === "horizontal"
        ? "horizontal"
        : "vertical";
}
