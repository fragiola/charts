import type { SeriesData } from "../data/series-data.ts";
import { pointScale } from "../scale/point-scale.ts";
import { barAnchorAt } from "./bar-anchor.ts";
import type { ChartView } from "./engine-types.ts";

/**
 * The pixels a point of a cartesian series is drawn at: a bar's end, a stacked point's place in
 * its stack, else its values through its axes (the middle of its band on a band axis).
 * Undefined when the series' axes are not in the view.
 */
export function pointPixels(
    view: ChartView,
    series: {
        readonly id: string;
        readonly xAxisId: string;
        readonly yAxisId: string;
    },
    stored: SeriesData,
    index: number,
): { readonly px: number; readonly py: number } | undefined {
    const xScale = view.axisBy[series.xAxisId]?.scale;
    const yScale = view.axisBy[series.yAxisId]?.scale;
    if (!xScale || !yScale) return undefined;
    const drawn = view.series.find((entry) => entry.seriesId === series.id);
    if (drawn?.kind === "bar") {
        // one bar by index, without mapping the series' other bars to pixels
        const bar = barAnchorAt(drawn, index);
        if (bar) return bar;
    }
    const y = drawn?.stack?.y1[index] ?? (stored.y[index] as number);
    // a bar is its category's: the band of its index. Any other point is at its values
    const point = drawn !== undefined && drawn.kind !== "bar";
    return {
        px:
            xScale.kind === "band" && !point
                ? xScale.position(index) + xScale.bandwidth / 2
                : pointScale(xScale).map(stored.x[index] as number),
        py:
            yScale.kind === "band" && !point
                ? yScale.position(index) + yScale.bandwidth / 2
                : pointScale(yScale).map(y),
    };
}
