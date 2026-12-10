import type { ChartData, StoredSeries } from "../data/create-chart-data.ts";
import { lowerBound } from "../downsample/visible-range.ts";
import { nearestByX } from "../hit/nearest-by-x.ts";
import type { SeriesKind } from "../model/chart-types.ts";
import { alongOrder, nearestInOrder } from "../navigation/series-order.ts";
import { pointScale } from "../scale/point-scale.ts";
import { timeBarSpan } from "../tick/time-bar-span.ts";
import type { ChartView, Hover, HoverTarget } from "./engine-types.ts";
import { withFields } from "./hover-at.ts";
import { pointPixels } from "./point-pixels.ts";

/**
 * The point nearest a place along a series' axis: a line's or an area's by binary search in its
 * sorted x, a rule's or a horizontal line's or area's in its order along x (or y, standing on a y
 * axis), in any order it is stored; `skipGaps`: a point with no value is passed over.
 */
function nearestAlong(
    stored: StoredSeries,
    kind: SeriesKind,
    horizontal: boolean,
    place: number,
    skipGaps: boolean,
): number {
    if (kind !== "rule" && !horizontal) {
        return nearestByX(stored.x, place, skipGaps ? stored.y : undefined);
    }
    const along = horizontal ? stored.y : stored.x;
    const across = horizontal ? stored.x : stored.y;
    return nearestInOrder(
        alongOrder(stored, horizontal),
        (i) => along[i] as number,
        (i) =>
            !Number.isNaN(along[i] as number) &&
            (!skipGaps || !Number.isNaN(across[i] as number)),
        place,
    );
}

/**
 * The first point of a bar series whose place is in `[start, end)`, or -1: by binary search when
 * it is sorted along the axis it is laid on (x, or y with `sorted: "y"`), else by a scan.
 */
function barIn(
    along: Float64Array,
    stored: StoredSeries,
    start: number,
    end: number,
): number {
    if (
        (stored.sorted && along === stored.x) ||
        (stored.sortedY === true && along === stored.y)
    ) {
        const index = lowerBound(along, start, stored.length);
        return index < stored.length && (along[index] as number) < end
            ? index
            : -1;
    }
    for (let index = 0; index < stored.length; index++) {
        const at = along[index] as number;
        if (at >= start && at < end) return index;
    }
    return -1;
}

/**
 * Every visible series' point at the hover's place: what a tooltip that lists all the series at
 * one x shows. The place is the hovered point's own value on each series' category or x axis
 * (the pointer's while no point is hovered); a bar series answers with the bar of the band
 * there (on a time axis, of the calendar interval there), a horizontal one along y (as a horizontal rule); a series on a continuous axis whose points do not reach the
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
        // a horizontal bar, rule, line or area is laid along y
        const horizontal = series.orientation === "horizontal";
        // the axis the series' points are laid along, and the pointer's pixel on it
        const along = view.axisBy[horizontal ? series.yAxisId : series.xAxisId];
        if (!along) continue;
        // the hovered point's pixel when its series is laid along the same dimension
        const sameWay =
            targetSeries !== undefined &&
            (targetSeries.orientation === "horizontal") === horizontal;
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
            index = nearestAlong(stored, series.kind, horizontal, place, false);
            if (
                index < 0 ||
                (horizontal ? stored.y : stored.x)[index] !== place ||
                Number.isNaN(
                    (horizontal ? stored.x : stored.y)[index] as number,
                )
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
        } else if (series.kind === "bar" && series.barInterval) {
            // a bar on a time axis: the bar of the interval the place is in (Issue #66; the
            // hovered point's place is its bar's middle, inside its interval)
            if (along.scale.kind !== "time") continue;
            const { timeZone, weekStart } = along.scale;
            const place = along.scale.invert(pixel);
            const [start, end] = timeBarSpan(
                place,
                series.barInterval,
                timeZone,
                weekStart,
            );
            index = barIn(horizontal ? stored.y : stored.x, stored, start, end);
            if (index < 0) continue;
            if (!series.bars.some((bar) => bar.index === index)) continue;
        } else {
            // a series whose points do not reach the place has no point there (never its
            // nearest one, however far)
            const place = along.scale.invert(pixel);
            const extent = horizontal ? stored.extent?.y : stored.extent?.x;
            if (!extent || place < extent[0] || place > extent[1]) continue;
            index = nearestAlong(stored, series.kind, horizontal, place, true);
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
