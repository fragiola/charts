import type { ChartState } from "../model/chart-types.ts";
import type { Range } from "../scale/range.ts";
import { widenDomain } from "../scale/widen-domain.ts";
import {
    seriesStacks,
    stackNameOf,
    valueAxisIdOf,
} from "../stack/series-stacks.ts";
import type { ChartData, StoredSeries } from "./create-chart-data.ts";

/** By stored series: the extents of its values above zero (a log axis' extent). */
const positives = new WeakMap<
    StoredSeries,
    { x?: Range | null; y?: Range | null }
>();

/** The extent of a stored series' positive values on a dimension (gaps left out). */
function positiveExtent(
    stored: StoredSeries,
    dimension: "x" | "y",
): Range | undefined {
    let known = positives.get(stored);
    if (!known) {
        known = {};
        positives.set(stored, known);
    }
    if (known[dimension] === undefined) {
        const values = stored[dimension];
        let low = Number.POSITIVE_INFINITY;
        let high = Number.NEGATIVE_INFINITY;
        for (let i = 0; i < stored.length; i++) {
            const value = values[i] as number;
            if (!(value > 0) || Number.isNaN(stored.y[i] as number)) continue;
            if (value < low) low = value;
            if (value > high) high = value;
        }
        known[dimension] = low <= high ? [low, high] : null;
    }
    return known[dimension] ?? undefined;
}

/**
 * The model's `extentOf` option over a data store: an axis' extent is the union of the extents
 * of the series drawn on it (hidden ones included, so hiding a series does not move the axis).
 *
 * - a band axis: its categories, `[0, count]`;
 * - a value axis: its stacks count by their layers (the sums, or 0 to 1 when expanded), and its
 *   bars and areas reach zero (what they are measured from), while lines and scatters keep the
 *   data's own ends;
 * - a log axis: only the values above zero count (a zero or a negative value has no place on
 *   it), and bars and areas do not reach zero;
 * - data with one value (flat, all-zero, a single point) gets a domain around it
 *   (`widenDomain`); no data at all: undefined.
 */
export function dataExtentOf(
    data: ChartData,
): (axisId: string, state: ChartState) => Range | undefined {
    return (axisId, state) => {
        const axis = state.axes.find((entry) => entry.id === axisId);
        if (!axis) return undefined;
        if (axis.scale === "band") {
            return [0, Math.max(1, axis.categories?.length ?? 0)];
        }
        const log = axis.scale === "log";
        let low = Number.POSITIVE_INFINITY;
        let high = Number.NEGATIVE_INFINITY;
        const add = (extent: Range | undefined) => {
            if (!extent) return;
            if (extent[0] < low) low = extent[0];
            if (extent[1] > high) high = extent[1];
        };
        let stacked = false;
        for (const series of state.series) {
            if (
                (axis.dimension === "x" ? series.xAxisId : series.yAxisId) !==
                axisId
            )
                continue;
            const stored = data.get(series.id);
            if (!stored) continue;
            const measured = valueAxisIdOf(series, state.axes) === axisId;
            if (measured && stackNameOf(series, state.axes) !== undefined) {
                stacked = true;
                continue;
            }
            add(
                log
                    ? positiveExtent(stored, axis.dimension)
                    : stored.extent?.[axis.dimension],
            );
            if (
                measured &&
                (series.kind === "bar" || series.kind === "area") &&
                !log &&
                stored.extent
            ) {
                add([0, 0]);
            }
        }
        if (stacked) {
            for (const stack of seriesStacks(state, data, false).stacks) {
                if (stack.valueAxisId !== axisId || !stack.extent) continue;
                add(
                    log
                        ? positiveRange(stack.extent)
                        : // a stack starts at zero, whatever its layers
                          [
                              Math.min(0, stack.extent[0]),
                              Math.max(0, stack.extent[1]),
                          ],
                );
            }
        }
        return low <= high ? widenDomain([low, high], axis.scale) : undefined;
    };
}

/** The part of a range above zero, if any. */
function positiveRange(range: Range): Range | undefined {
    if (!(range[1] > 0)) return undefined;
    return [range[0] > 0 ? range[0] : range[1], range[1]];
}
