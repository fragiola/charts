import type { AxisDescriptor, SeriesDescriptor } from "./chart-types.ts";

/**
 * Which way a bar grows (a rule stands): up and down from its band on x, or sideways from its
 * band on y.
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
 * The way a series' marks stand: a bar's or a rule's orientation (`barOrientation`); a line, an
 * area and a scatter run along x.
 */
export function seriesOrientation(
    series: SeriesDescriptor,
    axes: readonly AxisDescriptor[],
): BarOrientation {
    return series.kind === "bar" || series.kind === "rule"
        ? barOrientation(series, axes)
        : "vertical";
}
