import type { ChartState } from "../model/chart-types.ts";
import type { Range } from "../scale/range.ts";
import { widenDomain } from "../scale/widen-domain.ts";
import {
    seriesStacks,
    stackNameOf,
    valueAxisIdOf,
} from "../stack/series-stacks.ts";
import { BASE_FIELD, baseColumnOf } from "./base-column.ts";
import type { ChartData, StoredSeries } from "./create-chart-data.ts";
import { createExtentWindow, type ExtentWindow } from "./extent-window.ts";
import { streamWork } from "./stream-work.ts";

/**
 * By a stored series' lineage and column (and whether only the values above zero count): the
 * extremes of a column the store keeps no extent of (a log axis' values above zero, a range's
 * `base`), over every point but the last (which `update` may change), in a window that slides
 * with the series: a series that grows reads only its new points, and one that drops its head
 * lets its first points go without reading the others again.
 */
interface Counted {
    /** the place in the stream of the first point counted, and of the one after the last */
    first: number;
    end: number;
    readonly window: ExtentWindow;
}
const counts = new WeakMap<object, Map<string, Counted>>();

/**
 * The extent of a stored series' column (`x`, `y` or a field) over its points with a value (a
 * gap in `y` is left out, and so is a value that is not finite); `positive`: only its values
 * above zero (a log axis' extent).
 */
function columnExtent(
    stored: StoredSeries,
    column: "x" | "y" | typeof BASE_FIELD,
    positive: boolean,
): Range | undefined {
    const values =
        column === BASE_FIELD ? stored.fields?.[BASE_FIELD] : stored[column];
    if (!values) return undefined;
    let known = counts.get(stored.lineage);
    if (!known) {
        known = new Map();
        counts.set(stored.lineage, known);
    }
    const key = positive ? `${column}+` : column;
    const first = stored.first;
    // the points that no longer change: all but the last
    const end = first + Math.max(0, stored.length - 1);
    let counted = known.get(key);
    // an earlier snapshot than the one counted: counted again
    if (!counted || first < counted.first || end < counted.end) {
        counted = { first, end: first, window: createExtentWindow() };
        known.set(key, counted);
    }
    const valueAt = (i: number) => {
        const value = values[i] as number;
        return (positive ? value > 0 : Number.isFinite(value)) &&
            !Number.isNaN(stored.y[i] as number)
            ? value
            : undefined;
    };
    const from = Math.max(counted.end, first);
    for (let place = from; place < end; place++) {
        const value = valueAt(place - first);
        if (value !== undefined) counted.window.push(place, value);
    }
    streamWork.read += (end - from + 1) * 2;
    counted.end = end;
    counted.first = first;
    counted.window.dropBefore(first);
    let low = counted.window.low();
    let high = counted.window.high();
    // the last point is counted for this answer only
    const last = stored.length > 0 ? valueAt(stored.length - 1) : undefined;
    if (last !== undefined) {
        low = Math.min(low, last);
        high = Math.max(high, last);
    }
    return low <= high ? [low, high] : undefined;
}

/**
 * The model's `extentOf` option over a data store: an axis' extent is the union of the extents
 * of the series drawn on it (hidden ones included, so hiding a series does not move the axis).
 *
 * - a band axis: its categories, `[0, count]`;
 * - a value axis: its stacks count by their layers (the sums, or 0 to 1 when expanded), and its
 *   bars, areas and rules reach zero (what they are measured from), while lines and scatters keep
 *   the data's own ends; a ranged bar, area or rule (`fields.base`) spans its bases and its
 *   values, from the lowest of both to the highest, and does not reach zero;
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
                    ? columnExtent(stored, axis.dimension, true)
                    : stored.extent?.[axis.dimension],
            );
            if (
                !measured ||
                (series.kind !== "bar" &&
                    series.kind !== "area" &&
                    series.kind !== "rule")
            ) {
                continue;
            }
            // a ranged bar or area spans its base and its value, and does not reach zero
            if (baseColumnOf(series, stored, state.axes)) {
                add(columnExtent(stored, BASE_FIELD, log));
            } else if (!log && stored.extent) {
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
