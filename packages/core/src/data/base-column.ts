// The store convention of two-field series (Epic #62, Issue #57): a bar or an area series whose
// data has a `fields.base` column is drawn from `base` to `y` (a horizontal bar: from `base` to
// `x`, along its value axis): a band between two values, a floating bar. A stacked series is
// placed by its stack, which wins: its `base` is ignored. A rule (Issue #58) is a segment from its
// `base` to its value: a dumbbell's other end, an error bar's low.
import type { AxisDescriptor, SeriesDescriptor } from "../model/chart-types.ts";
import { stackNameOf } from "../stack/series-stacks.ts";
import type { SeriesData } from "./series-data.ts";

/** The store field a ranged series starts from. */
export const BASE_FIELD = "base";

/**
 * The column a series' marks start from on its value axis: its `fields.base`, when it is a bar,
 * an area or a rule that is not stacked; undefined otherwise (it starts at zero, or at its
 * stack's layer below).
 */
export function baseColumnOf(
    series: SeriesDescriptor,
    stored: SeriesData | undefined,
    axes: readonly AxisDescriptor[],
): Float64Array | undefined {
    const base = stored?.fields?.[BASE_FIELD];
    if (
        !base ||
        (series.kind !== "bar" &&
            series.kind !== "area" &&
            series.kind !== "rule")
    ) {
        return undefined;
    }
    return stackNameOf(series, axes) === undefined ? base : undefined;
}
