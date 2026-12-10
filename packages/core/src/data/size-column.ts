// The store convention of a bubble chart (Epic #62, Issue #59): a scatter series whose data has a
// `fields.size` column draws each point with an area proportional to its size. Every sized
// series of a chart shares one square-root scale over `[0, max |size|]` (hidden ones count, so
// hiding a series never rescales the others), mapped to its own `sizeRange` in CSS pixels.
import type { ChartState, SeriesDescriptor } from "../model/chart-types.ts";
import { columnExtent } from "./column-extent.ts";
import type { ChartData } from "./create-chart-data.ts";
import type { SeriesData } from "./series-data.ts";

/** The store field a bubble's size is in. */
export const SIZE_FIELD = "size";

/** A sized series' radius bounds in CSS pixels when its descriptor sets none (`sizeRange`). */
export const DEFAULT_SIZE_RANGE: readonly [number, number] = Object.freeze([
    2, 24,
]) as readonly [number, number];

/** The size column of a series: its `fields.size` when it is a scatter; undefined otherwise. */
export function sizeColumnOf(
    series: SeriesDescriptor,
    stored: SeriesData | undefined,
): Float64Array | undefined {
    return series.kind === "scatter" ? stored?.fields?.[SIZE_FIELD] : undefined;
}

/**
 * The top of a chart's size scale: the largest `|size|` of its sized series' points with a
 * value, hidden series included; 0 when it has none.
 */
export function sizeMaxOf(state: ChartState, data: ChartData): number {
    let max = 0;
    for (const series of state.series) {
        const stored = data.get(series.id);
        if (!stored || !sizeColumnOf(series, stored)) continue;
        const extent = columnExtent(stored, SIZE_FIELD, "magnitude");
        if (extent && extent[1] > max) max = extent[1];
    }
    return max;
}
