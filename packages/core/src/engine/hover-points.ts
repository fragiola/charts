import type { ChartData } from "../data/create-chart-data.ts";
import { nearestByX } from "../hit/nearest-by-x.ts";
import { pointScale } from "../scale/point-scale.ts";
import type { ChartView, Hover, HoverTarget } from "./engine-types.ts";
import { withFields } from "./hover-at.ts";
import { pointPixels } from "./point-pixels.ts";

/**
 * Every visible series' point at the hover's place: what a tooltip that lists all the series at
 * one x shows. The place is the hovered point's own value on each series' category or x axis
 * (the pointer's while no point is hovered); a bar series answers with the bar of the band
 * there, a horizontal one along y; a series on a continuous axis whose points do not reach the
 * place (it starts after it or ends before it) has none. Scatter series are left out but for the
 * hovered point itself: their points share no x. In the view's series order; empty when nothing
 * is there.
 */
export function hoverPoints(
    view: ChartView,
    data: ChartData,
    hover: Hover | null,
): HoverTarget[] {
    if (!hover) return [];
    const { target } = hover;
    const targetSeries = target
        ? view.series.find((entry) => entry.seriesId === target.seriesId)
        : undefined;
    const points: HoverTarget[] = [];
    for (const series of view.series) {
        if (target && series.seriesId === target.seriesId) {
            points.push(target);
            continue;
        }
        if (series.kind === "scatter" || series.kind === "layout") continue;
        const stored = data.get(series.seriesId);
        if (!stored) continue;
        const horizontal =
            series.kind === "bar" && series.orientation === "horizontal";
        // the axis the series' points are laid along, and the pointer's pixel on it
        const along = view.axisBy[horizontal ? series.yAxisId : series.xAxisId];
        if (!along) continue;
        // the hovered point's pixel when its series is laid along the same dimension
        const sameWay =
            targetSeries !== undefined &&
            (targetSeries.kind === "bar" &&
                targetSeries.orientation === "horizontal") === horizontal;
        const pixel = horizontal
            ? target && sameWay
                ? target.py
                : hover.y
            : target && sameWay
              ? target.px
              : hover.x;
        let index: number;
        if (along.scale.kind === "band" && series.kind !== "bar") {
            // a line's or an area's point of the category there: one with no value at that
            // category has no point at the place (never a neighbouring category's)
            const place = Math.round(pointScale(along.scale).invert(pixel));
            index = nearestByX(stored.x, place);
            if (
                index < 0 ||
                stored.x[index] !== place ||
                Number.isNaN(stored.y[index] as number)
            )
                continue;
        } else if (along.scale.kind === "band") {
            index = Math.floor(along.scale.invert(pixel));
            // a band's own pixel can sit on its far edge: the hovered point names its band
            if (target && sameWay && targetSeries?.kind === "bar") {
                index = target.index;
            }
            if (index < 0 || index >= stored.length) continue;
            // a category with no value draws no bar
            if (!series.bars.some((bar) => bar.index === index)) continue;
        } else {
            // a series whose points do not reach the place has no point there (never its
            // nearest one, however far)
            const place = along.scale.invert(pixel);
            const extent = stored.extent?.x;
            if (!extent || place < extent[0] || place > extent[1]) continue;
            index = nearestByX(stored.x, place, stored.y);
            if (index < 0) continue;
        }
        const pixels = pointPixels(
            view,
            {
                id: series.seriesId,
                xAxisId: series.xAxisId,
                yAxisId: series.yAxisId,
            },
            stored,
            index,
        );
        if (!pixels) continue;
        points.push(
            withFields(
                {
                    seriesId: series.seriesId,
                    index,
                    x: stored.x[index] ?? index,
                    y: stored.y[index] as number,
                    px: pixels.px,
                    py: pixels.py,
                },
                stored,
            ),
        );
    }
    return points;
}
