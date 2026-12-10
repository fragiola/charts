import type { BarInterval } from "../tick/time-bar-span.ts";
import { barOrientation } from "./bar-orientation.ts";
import type { AxisDescriptor, SeriesDescriptor } from "./chart-types.ts";

/**
 * A bar series' calendar interval when it stands on a time axis with `barInterval` (Issue #66):
 * its bars are placed by their `x` (a horizontal one's `y`), one per interval, and joined by that
 * value, not by index. Undefined for any other series (a bar on a band axis is its category's).
 */
export function barIntervalOf(
    series: SeriesDescriptor,
    axes: readonly AxisDescriptor[],
): BarInterval | undefined {
    if (series.kind !== "bar") return undefined;
    const alongId =
        barOrientation(series, axes) === "horizontal"
            ? series.yAxisId
            : series.xAxisId;
    const axis = axes.find((entry) => entry.id === alongId);
    return axis?.scale === "time" ? axis.barInterval : undefined;
}
