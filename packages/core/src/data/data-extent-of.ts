import { barIntervalOf } from "../model/bar-interval-of.ts";
import type { ChartState } from "../model/chart-types.ts";
import type { Range } from "../scale/range.ts";
import { widenDomain } from "../scale/widen-domain.ts";
import {
    seriesStacks,
    stackNameOf,
    valueAxisIdOf,
} from "../stack/series-stacks.ts";
import { timeBarSpan } from "../tick/time-bar-span.ts";
import { LOCAL_TIME_ZONE } from "../time-zone/resolve-time-zone.ts";
import { BASE_FIELD, baseColumnOf } from "./base-column.ts";
import { columnExtent } from "./column-extent.ts";
import type { ChartData } from "./create-chart-data.ts";

/**
 * The model's `extentOf` option over a data store: an axis' extent is the union of the extents
 * of the series drawn on it (hidden ones included, so hiding a series does not move the axis).
 *
 * - a band axis: its categories, `[0, count]`;
 * - a value axis: its stacks count by their layers (the sums, or 0 to 1 when expanded; a
 *   `silhouette` or `wiggle` stack only its layers' own extent, without zero), and its
 *   bars, areas and rules reach zero (what they are measured from), while lines and scatters keep
 *   the data's own ends; a ranged bar, area or rule (`fields.base`) spans its bases and its
 *   values, from the lowest of both to the highest, and does not reach zero;
 * - a time axis with a `barInterval`: its bars span their intervals, from the start of the first
 *   one to the end of the last;
 * - a log axis: only the values above zero count (a zero or a negative value has no place on
 *   it), and bars and areas do not reach zero;
 * - an annotation with `extent: true` counts its values on the axis (a line's value, a band's
 *   range, a point note's value; a log axis only those above zero), as data does;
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
            const own = log
                ? columnExtent(stored, axis.dimension, "positive")
                : stored.extent?.[axis.dimension];
            const interval = measured
                ? undefined
                : barIntervalOf(series, state.axes);
            if (own && interval !== undefined) {
                // a time bar spans its calendar interval: from the first one's start to the
                // last one's end
                const zone = axis.timeZone ?? state.timeZone ?? LOCAL_TIME_ZONE;
                const weekStart = axis.weekStart ?? state.weekStart ?? 1;
                add([
                    timeBarSpan(own[0], interval, zone, weekStart)[0],
                    timeBarSpan(own[1], interval, zone, weekStart)[1],
                ]);
            } else {
                add(own);
            }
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
                add(
                    columnExtent(
                        stored,
                        BASE_FIELD,
                        log ? "positive" : "finite",
                    ),
                );
            } else if (!log && stored.extent) {
                add([0, 0]);
            }
        }
        if (stacked) {
            // a streamgraph's baseline moves: its stacks span their own layers
            const floating =
                axis.stackOffset === "silhouette" ||
                axis.stackOffset === "wiggle";
            for (const stack of seriesStacks(state, data, false).stacks) {
                if (stack.valueAxisId !== axisId || !stack.extent) continue;
                add(
                    log
                        ? positiveRange(stack.extent)
                        : floating
                          ? stack.extent
                          : // a stack starts at zero, whatever its layers
                            [
                                Math.min(0, stack.extent[0]),
                                Math.max(0, stack.extent[1]),
                            ],
                );
            }
        }
        for (const annotation of state.annotations ?? []) {
            if (annotation.extent !== true) continue;
            const values =
                annotation.kind === "line"
                    ? annotation.axisId === axisId
                        ? [annotation.value]
                        : []
                    : annotation.kind === "band"
                      ? (annotation.ranges.find(
                            (entry) => entry.axisId === axisId,
                        )?.range ?? [])
                      : "values" in annotation &&
                          Object.hasOwn(annotation.values, axisId)
                        ? [annotation.values[axisId] as number]
                        : [];
            for (const value of values) {
                if (!log || value > 0) add([value, value]);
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
