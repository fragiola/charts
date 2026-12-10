// The cartesian series on the render pipeline (Epic G, #38): a scatter, line or area series' marks
// are buffers in data space that point at the data store's own arrays (no copy), made once per
// stored series; its axes' scales are the view transform. A zoom or a pan changes the transform
// only: the painters draw these columns through it (the canvas' density grid and gesture steps,
// WebGL's uniforms), and the hover reads the same columns through the scatter index. A stacked
// series' columns are its layer's (its end as y, its start as the area's base), made once per
// stack. A bar series' rectangles are buffers in the space of its two axes (band places along
// the band axis, values along the other), so a zoom or a pan of either is a transform too. A
// ranged area's base is its stored `fields.base` column, read as it is.
import type { Curve } from "../curve/curve.ts";
import type { SeriesData } from "../data/series-data.ts";
import type { BarRect } from "../geometry/bar-rects.ts";
import type { SeriesKind } from "../model/chart-types.ts";
import { createMarkBuffersBuilder } from "./create-mark-buffers-builder.ts";
import type { CircleRun, MarkBuffers, PolylineRun } from "./mark-buffers.ts";

/** How a line or an area series is drawn, beside its columns. */
export interface SeriesBuffersOptions {
    readonly curve?: Curve;
    readonly connectGaps?: boolean;
    /** an area's lower edge, per point: a stacked area's layer below, or a range's `base` */
    readonly base?: Float64Array;
}

const built = new WeakMap<SeriesData, Map<string, MarkBuffers>>();

/**
 * The buffers of a scatter (a circle per point), line or area series (one polyline through every
 * point, gaps where a value is missing) in data space, made once per columns (a stored series,
 * or a stacked series' layer). A circle's radius and the line's width are 0: the look's (the
 * app's tokens or paint function).
 */
export function seriesBuffers(
    seriesId: string,
    kind: SeriesKind,
    stored: SeriesData,
    options: SeriesBuffersOptions = {},
): MarkBuffers {
    let byKind = built.get(stored);
    const curve = options.curve ?? "linear";
    const key = [
        kind,
        seriesId,
        curve,
        options.connectGaps ? 1 : 0,
        options.base ? 1 : 0,
    ].join("\u0000");
    const known = byKind?.get(key);
    if (known) return known;
    const n = stored.x.length;
    const base = {
        length: kind === "scatter" ? n : 1,
        series: 0,
        index: 0,
        part: 0,
    };
    const run: CircleRun | PolylineRun =
        kind === "scatter"
            ? {
                  ...base,
                  kind: "circle",
                  cx: stored.x,
                  cy: stored.y,
                  r: 0,
                  anchorX: stored.x,
                  anchorY: stored.y,
                  value: stored.y,
              }
            : {
                  ...base,
                  kind: "polyline",
                  xs: stored.x,
                  ys: stored.y,
                  markStart: Uint32Array.of(0, n),
                  width: 0,
                  anchorX: n > 0 ? (stored.x[0] as number) : 0,
                  anchorY: n > 0 ? (stored.y[0] as number) : 0,
                  value: n > 0 ? (stored.y[0] as number) : 0,
                  ...(curve !== "linear" ? { curve } : {}),
                  ...(options.connectGaps ? { connectGaps: true } : {}),
                  ...(options.base ? { base: options.base } : {}),
              };
    const buffers: MarkBuffers = Object.freeze({
        runs: Object.freeze([Object.freeze(run)]),
        seriesIds: Object.freeze([seriesId]),
        parts: Object.freeze([]),
        count: run.length,
    });
    if (!byKind) {
        byKind = new Map();
        built.set(stored, byKind);
    }
    byKind.set(key, buffers);
    return buffers;
}

/**
 * A bar series' rectangles as buffers, in the space the rectangles are in (the view's: band
 * places and values, drawn through its axes' transform).
 */
export function barBuffers(bars: readonly BarRect[]): MarkBuffers {
    const builder = createMarkBuffersBuilder();
    for (const bar of bars) {
        builder
            .mark(bar.seriesId, bar.index, bar.anchorX, bar.anchorY, bar.value)
            .rect(bar.x, bar.y, bar.width, bar.height);
    }
    return builder.finish();
}
