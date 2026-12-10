import type { ViewTransform } from "../coord/view-transform.ts";
import type { Curve } from "../curve/curve.ts";
import type { PointFields } from "../data/point-fields.ts";
import type { AnnotationView } from "../geometry/annotation-views.ts";
import type { BarRect } from "../geometry/bar-rects.ts";
import type { Direction } from "../geometry/inline-range.ts";
import type { BufferView } from "../marks/create-buffer-view.ts";
import type { MarkBuffers } from "../marks/mark-buffers.ts";
import type { BarOrientation } from "../model/bar-orientation.ts";
import type { ChartTypes, SeriesKind } from "../model/chart-types.ts";
import type { BandScale } from "../scale/create-band-scale.ts";
import type { LinearScale } from "../scale/create-linear-scale.ts";
import type { LogScale } from "../scale/create-log-scale.ts";
import type { TimeScale } from "../scale/create-time-scale.ts";
import type { Range } from "../scale/range.ts";
import type { StackedColumn } from "../stack/stack-series.ts";
import type { BarInterval } from "../tick/time-bar-span.ts";
import type { TimeInterval } from "../tick/time-ticks.ts";

/** Space kept around the plot for the axes, in pixels; sides are logical. */
export interface Insets {
    readonly top: number;
    readonly bottom: number;
    readonly start: number;
    readonly end: number;
}

/** The plot area inside the measured element, in its pixels (physical: x from the left). */
export interface PlotRect {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

/** A tick: its value (an instant, a number, or a band's index) and its pixel along the axis. */
export interface Tick {
    readonly value: number;
    readonly position: number;
}

export type AxisScale = LinearScale | TimeScale | BandScale | LogScale;

/** An axis as drawn now. */
export interface AxisView<T extends ChartTypes = ChartTypes> {
    readonly axisId: T["axisId"];
    readonly dimension: "x" | "y";
    readonly scale: AxisScale;
    /** the shown domain (a band axis: the band places shown, `[0, categories]` when not zoomed) */
    readonly domain: Range;
    readonly zoomed: boolean;
    readonly ticks: readonly Tick[];
    /** a time axis' tick interval (the app picks its format from it) */
    readonly interval?: TimeInterval;
    /** a time axis' bars' calendar interval (`AxisDescriptor.barInterval`), when it has bars */
    readonly barInterval?: BarInterval;
}

/** A visible series as drawn now: its downsampled geometry, for any renderer. */
export interface SeriesView<T extends ChartTypes = ChartTypes> {
    readonly seriesId: T["seriesId"];
    /**
     * its place among the document's series, from 1 (hidden ones count, so hiding a series
     * moves no colour): the `<n>` of its tokens `--charts-series-<n>-*` and of `data-series-index`
     */
    readonly index: number;
    readonly kind: SeriesKind;
    readonly xAxisId: T["axisId"];
    readonly yAxisId: T["axisId"];
    /** the drawn points' pixels, interleaved `[x0, y0, ...]` (a canvas draws these) */
    readonly points: Float32Array;
    readonly length: number;
    /** the data index of the first drawn point */
    readonly start: number;
    /** whether points were dropped: when not, drawn point `i` is data point `start + i` */
    readonly downsampled: boolean;
    /**
     * SVG path data: the line, or the area down to zero (a stacked area: down to the layer
     * below; a ranged area, `fields.base`: along its base), along the series' curve; empty for
     * scatter and bars
     */
    readonly path: string;
    /** SVG path data of the line through the points (an area's top edge); empty for scatter and bars */
    readonly line: string;
    /**
     * SVG path data of an area's lower edge (a ranged area's base, a stacked area's layer
     * below), along the series' curve; empty when the area's base is flat, and for the other kinds
     */
    readonly baseLine: string;
    /**
     * an area's lower edge in pixels (a stacked area's layer below, a ranged area's base),
     * interleaved as `points` (its own points when the series is downsampled, with the same runs
     * between gaps); empty when the area's base is flat, but for a horizontal area, whose flat
     * base is a point at its value axis' zero across from each of its points (what the canvas and
     * the worker close it on; `baseLine` stays empty)
     */
    readonly base: Float32Array;
    readonly baseLength: number;
    /** how the line joins its points (a downsampled line is drawn straight whatever it is) */
    readonly curve: Curve;
    /** the line runs over its missing points */
    readonly connectGaps: boolean;
    /** the series' layer in its stack, per data index, in its value axis' units; absent: not stacked */
    readonly stack?: StackedColumn;
    /** a bar series' rectangles, in pixels */
    readonly bars: readonly BarRect[];
    /**
     * a sized scatter's (`fields.size`, a bubble chart) radius bounds in CSS pixels, its
     * descriptor's `sizeRange` or `[2, 24]`; absent: not sized (its points are the look's size)
     */
    readonly sizeRange?: readonly [number, number];
    /**
     * a sized scatter's radius per data point in CSS pixels (point `i` of `points` is data point
     * `start + i`), on the chart's size scale (`sizeRadius`); 0 where it draws no point (a size
     * of 0, below 0 or missing). Computed when first read; absent: not sized
     */
    readonly radii?: Float32Array;
    /**
     * which way a bar series' bars grow, a rule stands, or a line or an area runs (`"horizontal"`:
     * along y, measured on x); `"vertical"` for a scatter
     */
    readonly orientation: BarOrientation;
    /**
     * a bar series on a time axis (`AxisDescriptor.barInterval`): the calendar interval each of
     * its bars spans; its bars are placed, and its points joined, by their `x` (a horizontal
     * one's `y`), not by their index
     */
    readonly barInterval?: BarInterval;
    /**
     * the series' marks on the render pipeline: a scatter's points and a line's or an
     * area's vertices in data space (the data store's own arrays, or a stacked series' layer), a
     * bar series' rectangles in the space of its axes (band places and values); what the
     * painters draw through `transform`
     */
    readonly buffers: MarkBuffers;
    /** the buffers' space to pixels: the series' axes */
    readonly transform: ViewTransform;
}

/** Everything a renderer needs, computed by the engine: no pixel is decided by a renderer. */
export interface ChartView<T extends ChartTypes = ChartTypes> {
    readonly width: number;
    readonly height: number;
    readonly plot: PlotRect;
    readonly direction: Direction;
    readonly axes: readonly AxisView<T>[];
    /** the axes by id: read it with a typed id (`axisBy[axisId]`) */
    readonly axisBy: { readonly [axisId: string]: AxisView<T> };
    readonly series: readonly SeriesView<T>[];
    /** the marks of the engine's layout (polar, hierarchy, ...), when it has one */
    readonly layout?: BufferView;
    /**
     * the annotations as drawn, in the document's order, from the axes' maps (a zoom or a pan
     * step places them again, no layout); one with no place in the view is left out
     */
    readonly annotations: readonly AnnotationView<T>[];
}

/** The point under the pointer. */
export interface HoverTarget<T extends ChartTypes = ChartTypes> {
    readonly seriesId: T["seriesId"];
    readonly index: number;
    /** its values */
    readonly x: number;
    readonly y: number;
    /** its pixels */
    readonly px: number;
    readonly py: number;
    /** its other values, when its series has fields (`{ base }` of a range: `pointFields`) */
    readonly fields?: PointFields;
    /** its radius in CSS pixels, when its series is a sized scatter (a bubble) */
    readonly r?: number;
}

/** The pointer over the plot (engine view state, not a command): position and target. */
export interface Hover<T extends ChartTypes = ChartTypes> {
    readonly x: number;
    readonly y: number;
    readonly target: HoverTarget<T> | null;
}

/** What the last view computation cost (a report for the perf harness, never a gate). */
export interface ViewStats {
    readonly computeMs: number;
    /** series whose geometry was recomputed (the others were reused) */
    readonly recomputedSeries: number;
    /** how many views were computed so far */
    readonly computations: number;
    /**
     * layouts run so far: series buffers made, and a family layout's marks or buffers
     * placed; a viewport step runs none on the pipeline (a report and a test)
     */
    readonly layoutRuns: number;
}

/** The point with the keyboard focus, with its values and pixels. */
export interface FocusTarget<T extends ChartTypes = ChartTypes> {
    readonly seriesId: T["seriesId"];
    readonly index: number;
    readonly x: number;
    readonly y: number;
    readonly px: number;
    readonly py: number;
    /** its pixels are inside the plot */
    readonly inPlot: boolean;
    /** its radius in CSS pixels, when its series is a sized scatter (a bubble) */
    readonly r?: number;
}

/**
 * The series with the keyboard focus (the focus at the series level), with the box its data
 * takes in the plot, in the plot element's pixels: the span of its x values and of its y values
 * through its axes, kept inside the plot (the plot's whole span along a band axis, and along
 * the value axis of bars, areas and stacks, which do not end at their values).
 */
export interface SeriesFocusTarget<T extends ChartTypes = ChartTypes> {
    readonly seriesId: T["seriesId"];
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

/**
 * What changed in the engine: the view, the hover, a gesture starting or ending, the plot's DOM
 * focus, or a new announcement.
 */
export type EngineChange =
    | "view"
    | "hover"
    | "gesture"
    | "focus"
    | "announcement";
