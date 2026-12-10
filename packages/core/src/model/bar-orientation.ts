import type { AxisDescriptor, SeriesDescriptor } from "./chart-types.ts";

/**
 * Which way a bar grows (a rule stands, a line or an area runs): up and down from its band on x,
 * or sideways from its band on y (a horizontal line or area runs along y and measures on x).
 */
export type BarOrientation = "vertical" | "horizontal";

/**
 * A bar series' orientation: its own `orientation`, else horizontal when its y axis places bars
 * (a band axis, or a time axis with a `barInterval`) and its x axis does not (the axes swapped),
 * else vertical. A band axis places them before a time one: a band y over a time x with an
 * interval is horizontal.
 */
export function barOrientation(
    series: SeriesDescriptor,
    axes: readonly AxisDescriptor[],
): BarOrientation {
    if (series.orientation) return series.orientation;
    const x = axes.find((entry) => entry.id === series.xAxisId);
    const y = axes.find((entry) => entry.id === series.yAxisId);
    const timeBars = (axis: AxisDescriptor | undefined) =>
        axis?.scale === "time" && axis.barInterval !== undefined;
    // a band axis places the bars before a time axis does (a band y over a time x with an
    // interval is an x-range: its bars still grow along x)
    if (y?.scale === "band" || x?.scale === "band") {
        return y?.scale === "band" && x?.scale !== "band"
            ? "horizontal"
            : "vertical";
    }
    return timeBars(y) && !timeBars(x) ? "horizontal" : "vertical";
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
