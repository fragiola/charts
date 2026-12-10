// The annotations as drawn (Issue #64): pixels from the axes' maps only, so a zoom or a pan step
// places them again without a layout (AGENTS.md rule 7). Every renderer shows them through the
// same SVG parts.
import { axisPixel } from "../engine/axis-pixel.ts";
import type { AxisView, PlotRect } from "../engine/engine-types.ts";
import type {
    Annotation,
    AnnotationIdOf,
    ChartTypes,
    PointRef,
} from "../model/chart-types.ts";
import { pointScale } from "../scale/point-scale.ts";
import type { Direction } from "./inline-range.ts";

/** What every drawn annotation has. */
export interface AnnotationViewBase<T extends ChartTypes = ChartTypes> {
    readonly annotationId: AnnotationIdOf<T>;
    /** the annotation as the model holds it */
    readonly annotation: Annotation<T>;
    /**
     * it shows in the plot: a line's pixel, a point's pixels, or some of a band's range lie
     * inside the plot (false when zoomed or panned away from it)
     */
    readonly inPlot: boolean;
    /**
     * where the app's label goes, in pixels: a vertical line's top end, a horizontal line's
     * end in the reading direction, a band's top corner at the start of the reading direction, a
     * point itself
     */
    readonly label: { readonly x: number; readonly y: number };
}

/**
 * A reference line as drawn: across the plot at its value (vertical for an x axis, horizontal
 * for a y axis), at its pixel even when that is outside the plot.
 */
export interface LineAnnotationView<T extends ChartTypes = ChartTypes>
    extends AnnotationViewBase<T> {
    readonly kind: "line";
    readonly axisId: T["axisId"];
    readonly dimension: "x" | "y";
    readonly x1: number;
    readonly y1: number;
    readonly x2: number;
    readonly y2: number;
}

/**
 * A band or a region as drawn: its rectangle, cut at the plot's edges (a dimension with no
 * range spans the plot), as the brush's.
 */
export interface BandAnnotationView<T extends ChartTypes = ChartTypes>
    extends AnnotationViewBase<T> {
    readonly kind: "band";
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

/** A point note as drawn: its pixels, even outside the plot. */
export interface PointAnnotationView<T extends ChartTypes = ChartTypes>
    extends AnnotationViewBase<T> {
    readonly kind: "point";
    readonly x: number;
    readonly y: number;
}

/** An annotation as drawn, in the plot element's pixels. */
export type AnnotationView<T extends ChartTypes = ChartTypes> =
    | LineAnnotationView<T>
    | BandAnnotationView<T>
    | PointAnnotationView<T>;

const clamp = (value: number, low: number, high: number) =>
    Math.min(high, Math.max(low, value));

const axisOf = (
    axisBy: { readonly [axisId: string]: AxisView },
    axisId: string,
): AxisView | undefined =>
    Object.hasOwn(axisBy, axisId) ? axisBy[axisId] : undefined;

/**
 * The annotations as drawn, in order. One with no place in the view is left out: a value a log
 * axis cannot show (≤ 0), a point of a hidden series or past its data (`pointAt` gives none).
 * `pointAt` is a series point's pixels.
 */
export function annotationViews<T extends ChartTypes = ChartTypes>(
    annotations: readonly Annotation<T>[],
    plot: PlotRect,
    direction: Direction,
    axisBy: { readonly [axisId: string]: AxisView<T> },
    pointAt: (
        ref: PointRef<T>,
    ) => { readonly x: number; readonly y: number } | undefined,
): AnnotationView<T>[] {
    const left = plot.x;
    const right = plot.x + plot.width;
    const top = plot.y;
    const bottom = plot.y + plot.height;
    const inside = (low: number, high: number, from: number, to: number) =>
        plot.width > 0 && plot.height > 0 && high >= from && low <= to;
    const views: AnnotationView<T>[] = [];
    for (const annotation of annotations) {
        const base = { annotationId: annotation.id, annotation };
        if (annotation.kind === "line") {
            const axis = axisOf(axisBy, annotation.axisId);
            const pixel = axis ? axisPixel(axis, annotation.value) : Number.NaN;
            if (!axis || !Number.isFinite(pixel)) continue;
            const vertical = axis.dimension === "x";
            views.push(
                Object.freeze({
                    ...base,
                    kind: "line",
                    axisId: annotation.axisId,
                    dimension: axis.dimension,
                    x1: vertical ? pixel : left,
                    y1: vertical ? top : pixel,
                    x2: vertical ? pixel : right,
                    y2: vertical ? bottom : pixel,
                    inPlot: vertical
                        ? inside(pixel, pixel, left, right)
                        : inside(pixel, pixel, top, bottom),
                    label: Object.freeze(
                        vertical
                            ? { x: pixel, y: top }
                            : {
                                  x: direction === "rtl" ? left : right,
                                  y: pixel,
                              },
                    ),
                }),
            );
        } else if (annotation.kind === "band") {
            let x = left;
            let y = top;
            let width = plot.width;
            let height = plot.height;
            let inPlot = plot.width > 0 && plot.height > 0;
            const done = { x: false, y: false };
            for (const { axisId, range } of annotation.ranges) {
                const axis = axisOf(axisBy, axisId);
                if (!axis || done[axis.dimension]) continue;
                const a = axisPixel(axis, range[0]);
                const b = axisPixel(axis, range[1]);
                if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
                done[axis.dimension] = true;
                const low = Math.min(a, b);
                const high = Math.max(a, b);
                if (axis.dimension === "x") {
                    x = clamp(low, left, right);
                    width = clamp(high, left, right) - x;
                    inPlot &&= inside(low, high, left, right);
                } else {
                    y = clamp(low, top, bottom);
                    height = clamp(high, top, bottom) - y;
                    inPlot &&= inside(low, high, top, bottom);
                }
            }
            if (!done.x && !done.y) continue;
            views.push(
                Object.freeze({
                    ...base,
                    kind: "band",
                    x,
                    y,
                    width,
                    height,
                    inPlot,
                    label: Object.freeze({
                        x: direction === "rtl" ? x + width : x,
                        y,
                    }),
                }),
            );
        } else {
            let px = Number.NaN;
            let py = Number.NaN;
            if ("at" in annotation) {
                const pixels = pointAt(annotation.at);
                if (pixels) {
                    px = pixels.x;
                    py = pixels.y;
                }
            } else {
                for (const [axisId, value] of Object.entries(
                    annotation.values,
                )) {
                    const axis = axisOf(axisBy, axisId);
                    if (!axis) continue;
                    const pixel = pointScale(axis.scale).map(value);
                    if (axis.dimension === "x" && Number.isNaN(px)) px = pixel;
                    if (axis.dimension === "y" && Number.isNaN(py)) py = pixel;
                }
            }
            if (!Number.isFinite(px) || !Number.isFinite(py)) continue;
            views.push(
                Object.freeze({
                    ...base,
                    kind: "point",
                    x: px,
                    y: py,
                    inPlot:
                        inside(px, px, left, right) &&
                        inside(py, py, top, bottom),
                    label: Object.freeze({ x: px, y: py }),
                }),
            );
        }
    }
    return views;
}
