// The points a brush holds, for an app that selects with it (`selection.set`): the brush only
// marks a region, and what happens there is the app's choice (decision 152).

import { baseColumnOf } from "../data/base-column.ts";
import type { ChartData } from "../data/create-chart-data.ts";
import { lowerBound } from "../downsample/visible-range.ts";
import { barIntervalOf } from "../model/bar-interval-of.ts";
import type {
    Brush,
    ChartState,
    ChartTypes,
    PointRef,
} from "../model/chart-types.ts";
import { bandMiddle } from "../scale/band-middle.ts";
import type { Range } from "../scale/range.ts";
import { seriesStacks, valueAxisIdOf } from "../stack/series-stacks.ts";

/** Whether the span between two values meets a range (a missing value: never). */
const meets = (a: number, b: number, range: Range) =>
    Math.max(a, b) >= range[0] && Math.min(a, b) <= range[1];

export interface PointsInBrushOptions {
    /** stops after this many points (a brush over a million points is a million references) */
    readonly limit?: number;
}

/**
 * The points of the visible series inside a brush (the state's own by default), in series then
 * index order. A series counts when the brush has a range on one of its axes, and a point when
 * its place is inside every such range; a missing value is never inside. A point's place is
 * where it is drawn: a stacked series' value is where its layer ends (not its own value), and
 * on a band axis a point is at its band's middle (a bar in the band of its index, a line's, an
 * area's or a scatter's point in its category's); a floating bar or a rule with a `fields.base`
 * is inside when its span from its base to its value meets the range on its value axis.
 */
export function pointsInBrush<T extends ChartTypes = ChartTypes>(
    state: ChartState<T>,
    data: ChartData<T>,
    brush: Brush<T> | null = state.brush,
    options: PointsInBrushOptions = {},
): PointRef<T>[] {
    const points: PointRef<T>[] = [];
    if (!brush) return points;
    const limit = options.limit ?? Number.POSITIVE_INFINITY;
    const rangeOf = (axisId: string): Range | undefined =>
        brush.ranges.find((entry) => entry.axisId === axisId)?.range;
    /** a band axis' middle of a band from its place; undefined for any other axis */
    const middleOf = (axisId: string) => {
        const axis = state.axes.find((entry) => entry.id === axisId);
        return axis?.scale === "band" ? bandMiddle(axis) : undefined;
    };
    const stacks = seriesStacks(state, data, true).bySeries;
    for (const series of state.series) {
        if (series.hidden || points.length >= limit) continue;
        const xRange = rangeOf(series.xAxisId);
        const yRange = rangeOf(series.yAxisId);
        const stored = data.get(series.id);
        if (!stored || (!xRange && !yRange)) continue;
        const xBand = middleOf(series.xAxisId);
        const yBand = middleOf(series.yAxisId);
        // a stacked series is drawn where its layer ends, along its value axis
        const valueOnX = valueAxisIdOf(series, state.axes) === series.xAxisId;
        const layer = stacks.get(series.id)?.y1;
        const stackedX = layer !== undefined && valueOnX;
        const xs = stackedX ? layer : stored.x;
        const ys = layer !== undefined && !stackedX ? layer : stored.y;
        // a sorted x narrows the scan to the range by two binary searches
        const narrow =
            xRange && xBand === undefined && !stackedX && stored.sorted;
        const from = narrow
            ? lowerBound(stored.x, xRange[0], stored.length)
            : 0;
        // on a band axis a bar is in the band of its index, any other point (a bar on a time
        // axis too) in its value's
        const byIndex =
            series.kind === "bar" &&
            barIntervalOf(series, state.axes) === undefined;
        // a missing value is never inside, whatever its layer holds (a bar's: its value's)
        const checkX = !byIndex || valueOnX;
        const checkY = !byIndex || !valueOnX;
        // a floating bar or a rule is inside when its span from its base meets the range
        const base =
            series.kind === "bar" || series.kind === "rule"
                ? baseColumnOf(series, stored, state.axes)
                : undefined;
        for (let index = from; index < stored.length; index++) {
            if (
                (checkX && Number.isNaN(stored.x[index] as number)) ||
                (checkY && Number.isNaN(stored.y[index] as number))
            )
                continue;
            const x =
                xBand === undefined
                    ? (xs[index] as number)
                    : (byIndex ? index : (stored.x[index] as number)) + xBand;
            const y =
                yBand === undefined
                    ? (ys[index] as number)
                    : (byIndex ? index : (stored.y[index] as number)) + yBand;
            const from = base ? (base[index] as number) : Number.NaN;
            if (
                xRange &&
                !(base && valueOnX
                    ? meets(from, x, xRange)
                    : x >= xRange[0] && x <= xRange[1])
            ) {
                if (narrow && x > xRange[1]) break;
                continue;
            }
            if (
                yRange &&
                !(base && !valueOnX
                    ? meets(from, y, yRange)
                    : y >= yRange[0] && y <= yRange[1])
            )
                continue;
            points.push({ seriesId: series.id, index });
            if (points.length >= limit) break;
        }
    }
    return points;
}
