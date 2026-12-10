// A rule series' segments (Issue #58): one per point, from its base end to its value end, with
// optional caps across each end (an error bar's whiskers). The view projects them once per
// series view (`projectRules`); the SVG parts read them as data (`ruleSegments`, `rulePath`), and
// the canvas and worker painters trace the same segments and caps (`traceRules`).
import { createPathData } from "../curve/create-path-data.ts";
import type { PathSink } from "../curve/path-sink.ts";
import { BASE_FIELD } from "../data/base-column.ts";
import type { ChartData } from "../data/create-chart-data.ts";
import type { SeriesData } from "../data/series-data.ts";
import type { SeriesView } from "../engine/engine-types.ts";
import type { BarOrientation } from "../model/bar-orientation.ts";
import type { ChartTypes } from "../model/chart-types.ts";
import type { PixelMap } from "./project-points.ts";

/** A drawn rule: its point, its values and the pixels of both its ends. */
export interface ChartRuleDatum<T extends ChartTypes = ChartTypes> {
    readonly seriesId: T["seriesId"];
    readonly index: number;
    readonly x: number;
    readonly y: number;
    /** where it starts on its value axis (its series' `fields.base`); undefined: the axis' zero */
    readonly base: number | undefined;
    /** its value end's pixels */
    readonly px: number;
    readonly py: number;
    /** its base end's pixels */
    readonly bx: number;
    readonly by: number;
}

/** A rule series' ends in pixels, interleaved as a view's points (`NaN`: no segment). */
export interface ProjectedRules {
    readonly points: Float32Array;
    readonly base: Float32Array;
}

/**
 * A rule series' value ends and base ends in pixels. A vertical rule stands at its `x`, from its
 * base to its `y`; a horizontal one at its `y`, from its base to its `x`. `base`: its
 * `fields.base`, or one value for every point. A point with no value, or no base, has `NaN` ends.
 */
export function projectRules(
    stored: SeriesData,
    base: Float64Array | number,
    horizontal: boolean,
    xScale: PixelMap,
    yScale: PixelMap,
): ProjectedRules {
    const n = stored.x.length;
    const points = new Float32Array(n * 2);
    const ends = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
        const x = stored.x[i] as number;
        const y = stored.y[i] as number;
        const from = typeof base === "number" ? base : (base[i] ?? Number.NaN);
        if (Number.isNaN(x + y + from)) {
            points[i * 2] = Number.NaN;
            points[i * 2 + 1] = Number.NaN;
            ends[i * 2] = Number.NaN;
            ends[i * 2 + 1] = Number.NaN;
            continue;
        }
        const px = xScale.map(x);
        const py = yScale.map(y);
        points[i * 2] = px;
        points[i * 2 + 1] = py;
        ends[i * 2] = horizontal ? xScale.map(from) : px;
        ends[i * 2 + 1] = horizontal ? py : yScale.map(from);
    }
    return { points, base: ends };
}

/**
 * Traces `length` rules: a segment from each base end to its value end, and with `cap` (pixels,
 * across the segment) a cap centred on each end. Skips a rule with an end that is not finite.
 */
export function traceRules(
    sink: PathSink,
    points: ArrayLike<number>,
    base: ArrayLike<number>,
    length: number,
    cap: number,
    orientation: BarOrientation,
): void {
    const half = cap / 2;
    const across = (x: number, y: number) => {
        if (orientation === "horizontal") {
            sink.moveTo(x, y - half);
            sink.lineTo(x, y + half);
        } else {
            sink.moveTo(x - half, y);
            sink.lineTo(x + half, y);
        }
    };
    for (let i = 0; i < length; i++) {
        const px = points[i * 2] as number;
        const py = points[i * 2 + 1] as number;
        const bx = base[i * 2] as number;
        const by = base[i * 2 + 1] as number;
        if (!Number.isFinite(px + py + bx + by)) continue;
        sink.moveTo(bx, by);
        sink.lineTo(px, py);
        if (half > 0) {
            across(bx, by);
            across(px, py);
        }
    }
}

/**
 * A rule series' drawn rules, one each: none when it draws more than `max` (a mark per point
 * would be a canvas' job). A point with no value or no base draws none.
 */
export function ruleSegments<T extends ChartTypes = ChartTypes>(
    view: SeriesView<T>,
    data: ChartData<T>,
    max: number,
): ChartRuleDatum<T>[] {
    const stored = data.get(view.seriesId);
    if (!stored || view.kind !== "rule" || view.length > max) return [];
    const bases = stored.fields?.[BASE_FIELD];
    const { points, base } = view;
    const list: ChartRuleDatum<T>[] = [];
    for (let i = 0; i < view.length; i++) {
        const index = view.start + i;
        const px = points[i * 2] as number;
        const py = points[i * 2 + 1] as number;
        const bx = base[i * 2] as number;
        const by = base[i * 2 + 1] as number;
        if (!Number.isFinite(px + py + bx + by)) continue;
        list.push({
            seriesId: view.seriesId,
            index,
            x: stored.x[index] as number,
            y: stored.y[index] as number,
            base: bases ? (bases[index] as number) : undefined,
            px,
            py,
            bx,
            by,
        });
    }
    return list;
}

/**
 * The `d` of one rule: its segment from its base end to its value end, and with `cap` (pixels) a
 * cap across each end, perpendicular to the segment (`orientation`: the series').
 */
export function rulePath(
    rule: {
        readonly px: number;
        readonly py: number;
        readonly bx: number;
        readonly by: number;
    },
    cap = 0,
    orientation: BarOrientation = "vertical",
): string {
    const path = createPathData();
    traceRules(
        path,
        Float32Array.of(rule.px, rule.py),
        Float32Array.of(rule.bx, rule.by),
        1,
        cap,
        orientation,
    );
    return path.toString();
}
