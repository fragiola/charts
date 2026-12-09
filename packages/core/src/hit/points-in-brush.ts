// The points a brush holds, for an app that selects with it (`selection.set`): the brush only
// marks a region, and what happens there is the app's choice (decision 152).
import type { ChartData } from "../data/create-chart-data.ts";
import { lowerBound } from "../downsample/visible-range.ts";
import type {
    Brush,
    ChartState,
    ChartTypes,
    PointRef,
} from "../model/chart-types.ts";
import type { Range } from "../scale/range.ts";

export interface PointsInBrushOptions {
    /** stops after this many points (a brush over a million points is a million references) */
    readonly limit?: number;
}

/**
 * The points of the visible series inside a brush (the state's own by default), in series then
 * index order. A series counts when the brush has a range on one of its axes, and a point when
 * its value is inside every such range; a missing value is never inside. Values are the
 * series' own (a stacked series by its value, not by where its layer ends), and a point's
 * place on a band axis is its band's middle (`index + 0.5`).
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
    const isBand = (axisId: string) =>
        state.axes.find((axis) => axis.id === axisId)?.scale === "band";
    for (const series of state.series) {
        if (series.hidden || points.length >= limit) continue;
        const xRange = rangeOf(series.xAxisId);
        const yRange = rangeOf(series.yAxisId);
        const stored = data.get(series.id);
        if (!stored || (!xRange && !yRange)) continue;
        const xBand = isBand(series.xAxisId);
        const yBand = isBand(series.yAxisId);
        // a sorted x narrows the scan to the range by two binary searches
        const narrow = xRange && !xBand && stored.sorted;
        const from = narrow
            ? lowerBound(stored.x, xRange[0], stored.length)
            : 0;
        for (let index = from; index < stored.length; index++) {
            const x = xBand ? index + 0.5 : (stored.x[index] as number);
            const y = yBand ? index + 0.5 : (stored.y[index] as number);
            if (xRange && !(x >= xRange[0] && x <= xRange[1])) {
                if (narrow && x > xRange[1]) break;
                continue;
            }
            if (yRange ? !(y >= yRange[0] && y <= yRange[1]) : Number.isNaN(y))
                continue;
            points.push({ seriesId: series.id, index });
            if (points.length >= limit) break;
        }
    }
    return points;
}
