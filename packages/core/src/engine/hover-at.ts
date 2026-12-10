// Hit-testing the view at a pixel: the hover target, whatever renders the marks. Lines and areas
// answer by x (binary search in the series' data at the pointer's value, then the series whose
// point is nearest the pointer vertically, a stacked one at its layer's end); scatter by a grid over its data values, built once per
// stored series and queried through the scales, so a zoom never rebuilds it (a bubble, Issue #59,
// within its own radius when it is larger than the hover's); bars by containment;
// rules by their place along their axis (x, or y for a horizontal rule), then the series whose
// segment is nearest the pointer across it.
import type { ChartData, StoredSeries } from "../data/create-chart-data.ts";
import { pointFields } from "../data/point-fields.ts";
import {
    createScatterIndex,
    type IndexScale,
    type ScatterIndex,
} from "../hit/create-scatter-index.ts";
import { nearestByX } from "../hit/nearest-by-x.ts";
import { alongOrder, nearestInOrder } from "../navigation/series-order.ts";
import { pointScale } from "../scale/point-scale.ts";
import type {
    ChartView,
    Hover,
    HoverTarget,
    SeriesView,
} from "./engine-types.ts";

/** How near a scatter point must be, in pixels. */
const SCATTER_RADIUS = 24;

/**
 * From this many scatter points in the view (all series together) the scatter indexes are not
 * built on the first hover: the engine builds them in the page's idle time after the first frame,
 * and the hover answers "not ready" (no target) until every visible one is built.
 * Fewer build on the first query, in well under a frame.
 */
export const DEFERRED_INDEX_LENGTH = 500_000;

/** By stored series (a new object on every change of its data). */
const indexes = new WeakMap<StoredSeries, ScatterIndex>();

/** A stored series' scatter index (made, not built: it builds on a query or by `prepare`). */
export function scatterIndexOf(stored: StoredSeries): ScatterIndex {
    let index = indexes.get(stored);
    if (!index) {
        index = createScatterIndex(stored.x, stored.y, stored.length);
        indexes.set(stored, index);
    }
    return index;
}

/**
 * A grid is of the points of one snapshot. A series that only grew since (no dropped head)
 * keeps the grid of an earlier snapshot for the hover, with the points after it checked one by
 * one; past this many of them (or a 64th of the series, if more), the hover takes a new grid.
 */
const HIT_TAIL = 4096;
/** By a stored series' lineage: the snapshot whose grid answers the hover. */
const hitBases = new WeakMap<object, StoredSeries>();

/** The snapshot whose grid answers the hover for `stored`: itself, or an earlier one it grew from. */
function hitBaseOf(stored: StoredSeries): StoredSeries {
    const base = hitBases.get(stored.lineage);
    const last = (base?.length ?? 0) - 1;
    if (
        base &&
        base.first === stored.first &&
        base.length <= stored.length &&
        stored.length - base.length <= Math.max(HIT_TAIL, base.length / 64) &&
        // its points are still what the series holds (an `update` of its last point may have
        // been written to other arrays than the ones the grid reads)
        (last < 0 ||
            (Object.is(base.x[last], stored.x[last]) &&
                Object.is(base.y[last], stored.y[last])))
    ) {
        return base;
    }
    hitBases.set(stored.lineage, stored);
    return stored;
}

/**
 * The scatter point of a stored series nearest a pixel, within the hover's radius; a sized
 * series' (`radii`, its largest within `largest`) within `max(SCATTER_RADIUS, r)` of its centre,
 * and never one that draws no point (`r` 0).
 */
function nearestScatter(
    stored: StoredSeries,
    xScale: IndexScale,
    yScale: IndexScale,
    px: number,
    py: number,
    radii?: Float32Array,
    largest = 0,
): { readonly index: number; readonly distance: number } | undefined {
    const base = hitBaseOf(stored);
    const radius = Math.max(SCATTER_RADIUS, largest);
    const accept = radii
        ? (index: number, distance2: number) => {
              const r = radii[index] as number;
              return r > 0 && distance2 <= Math.max(SCATTER_RADIUS, r) ** 2;
          }
        : undefined;
    const hit = scatterIndexOf(base).nearest(
        xScale,
        yScale,
        px,
        py,
        radius,
        accept,
    );
    if (base === stored) return hit;
    let best = hit?.index ?? -1;
    let bestDistance = hit ? hit.distance * hit.distance : radius ** 2;
    // the points after the grid's, and its last one (which `update` may have moved since)
    for (let i = Math.max(0, base.length - 1); i < stored.length; i++) {
        const dx = xScale.map(stored.x[i] as number) - px;
        const dy = yScale.map(stored.y[i] as number) - py;
        const distance = dx * dx + dy * dy;
        if (
            (distance < bestDistance ||
                (distance === bestDistance && (best < 0 || i < best))) &&
            (accept === undefined || accept(i, distance))
        ) {
            bestDistance = distance;
            best = i;
        }
    }
    return best < 0
        ? undefined
        : { index: best, distance: Math.sqrt(bestDistance) };
}

/** The visible scatter series' indexes that are deferred and not built yet. */
export function pendingIndexes(
    view: ChartView,
    data: ChartData,
): ScatterIndex[] {
    // the view's scatter points together: their indexes are built one after the other
    const stored: StoredSeries[] = [];
    let total = 0;
    for (const series of view.series) {
        if (series.kind !== "scatter") continue;
        const entry = data.get(series.seriesId);
        if (!entry) continue;
        stored.push(entry);
        total += entry.length;
    }
    if (total < DEFERRED_INDEX_LENGTH) return [];
    const pending: ScatterIndex[] = [];
    for (const entry of stored) {
        const index = scatterIndexOf(hitBaseOf(entry));
        if (!index.built) pending.push(index);
    }
    return pending;
}

/**
 * The hover at `(x, y)` (pixels of the measured element), or null outside the plot. While a
 * deferred index is not built (`ready` false) the hover has no target: never a wrong point.
 */
export function hoverAt(
    view: ChartView,
    data: ChartData,
    x: number,
    y: number,
    ready = true,
): Hover | null {
    const { plot } = view;
    if (
        x < plot.x ||
        x > plot.x + plot.width ||
        y < plot.y ||
        y > plot.y + plot.height
    ) {
        return null;
    }
    if (!ready) return { x, y, target: null };
    let best: HoverTarget | null = null;
    let bestDistance = Number.POSITIVE_INFINITY;
    for (const series of view.series) {
        const xAxis = view.axisBy[series.xAxisId];
        const yAxis = view.axisBy[series.yAxisId];
        const stored = data.get(series.seriesId);
        if (!xAxis || !yAxis || !stored) continue;
        if (series.kind === "bar") {
            for (const rect of series.bars) {
                if (
                    x >= rect.x &&
                    x <= rect.x + rect.width &&
                    y >= rect.y &&
                    y <= rect.y + rect.height
                ) {
                    return {
                        x,
                        y,
                        target: withFields(
                            {
                                seriesId: series.seriesId,
                                index: rect.index,
                                x: stored.x[rect.index] ?? rect.index,
                                y: stored.y[rect.index] ?? rect.value,
                                px: rect.anchorX,
                                py: rect.anchorY,
                            },
                            stored,
                        ),
                    };
                }
            }
            continue;
        }
        // a point's place on each axis (the middle of its band on a band axis)
        const xScale = pointScale(xAxis.scale);
        const yScale = pointScale(yAxis.scale);
        if (series.kind === "scatter") {
            const radii = series.sizeRange ? series.radii : undefined;
            const hit = nearestScatter(
                stored,
                xScale,
                yScale,
                x,
                y,
                radii,
                series.sizeRange?.[1],
            );
            if (hit && hit.distance < bestDistance) {
                const valueX = stored.x[hit.index] as number;
                const valueY = stored.y[hit.index] as number;
                bestDistance = hit.distance;
                best = {
                    seriesId: series.seriesId,
                    index: hit.index,
                    x: valueX,
                    y: valueY,
                    px: xScale.map(valueX),
                    py: yScale.map(valueY),
                    ...(radii ? { r: radii[hit.index] as number } : {}),
                };
            }
            continue;
        }
        if (series.kind === "rule") {
            const hit = nearestRule(series, stored, xScale, yScale, x, y);
            if (hit && hit.distance < bestDistance) {
                bestDistance = hit.distance;
                best = hit.target;
            }
            continue;
        }
        // a horizontal line or area runs along y: its point nearest the pointer's y
        const horizontal = series.orientation === "horizontal";
        const index = horizontal
            ? nearestInOrder(
                  alongOrder(stored, true),
                  (i) => stored.y[i] as number,
                  (i) =>
                      !Number.isNaN(stored.x[i] as number) &&
                      !Number.isNaN(stored.y[i] as number),
                  yScale.invert(y),
              )
            : nearestByX(stored.x, xScale.invert(x), stored.y);
        if (index < 0) continue;
        const valueX = stored.x[index] as number;
        const valueY = stored.y[index] as number;
        const px = xScale.map(valueX);
        // a stacked series is where its layer ends, not where its own value would be
        const py = yScale.map(series.stack?.y1[index] ?? valueY);
        const distance = horizontal ? Math.abs(px - x) : Math.abs(py - y);
        if (distance < bestDistance) {
            bestDistance = distance;
            best = {
                seriesId: series.seriesId,
                index,
                x: valueX,
                y: valueY,
                px,
                py,
            };
        }
    }
    return { x, y, target: best && withFields(best, data.get(best.seriesId)) };
}

/**
 * A rule series' point nearest the pointer along its axis (its x; a horizontal rule's y), and
 * how far its segment is across (0 when the pointer is within its span).
 */
function nearestRule(
    series: SeriesView,
    stored: StoredSeries,
    xScale: IndexScale,
    yScale: IndexScale,
    x: number,
    y: number,
): { readonly target: HoverTarget; readonly distance: number } | undefined {
    const horizontal = series.orientation === "horizontal";
    const { points, base } = series;
    const along = horizontal ? stored.y : stored.x;
    const index = nearestInOrder(
        alongOrder(stored, horizontal),
        (i) => along[i] as number,
        (i) =>
            Number.isFinite(
                (points[i * 2] as number) +
                    (points[i * 2 + 1] as number) +
                    (base[i * 2] as number) +
                    (base[i * 2 + 1] as number),
            ),
        (horizontal ? yScale : xScale).invert(horizontal ? y : x),
    );
    if (index < 0) return undefined;
    const px = points[index * 2] as number;
    const py = points[index * 2 + 1] as number;
    const end = horizontal
        ? (base[index * 2] as number)
        : (base[index * 2 + 1] as number);
    const value = horizontal ? px : py;
    const pointer = horizontal ? x : y;
    const low = Math.min(value, end);
    const high = Math.max(value, end);
    return {
        target: {
            seriesId: series.seriesId,
            index,
            x: stored.x[index] as number,
            y: stored.y[index] as number,
            px,
            py,
        },
        distance:
            pointer < low ? low - pointer : pointer > high ? pointer - high : 0,
    };
}

/** A target with its series' other values at its index (`fields`), when it has any. */
export function withFields(
    target: HoverTarget,
    stored: StoredSeries | undefined,
): HoverTarget {
    const fields = pointFields(stored, target.index);
    return fields ? { ...target, fields } : target;
}
