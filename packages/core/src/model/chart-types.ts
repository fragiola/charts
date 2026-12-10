import type { Curve } from "../curve/curve.ts";
import type { Range } from "../scale/range.ts";
import type { StackOffset, StackOrder } from "../stack/stack-series.ts";
import type { BarInterval } from "../tick/time-bar-span.ts";
import type { WeekStart } from "../tick/time-ticks.ts";
import type { BarOrientation } from "./bar-orientation.ts";

/**
 * What an app declares about its chart: the ids of its series and of its axes, so a typo in a
 * command, a key or a part's prop fails to compile.
 *
 * ```ts
 * type Types = { seriesId: "revenue" | "cost"; axisId: "time" | "amount" };
 * const model = createChartModel<Types>(document);
 * model.run("series.hide", { seriesId: "revenue" });
 * ```
 *
 * Without one, every id is a `string`. `annotationId` is optional: a registry without it keeps
 * every annotation id a `string` (`AnnotationIdOf`).
 */
export interface ChartTypes {
    readonly seriesId: string;
    readonly axisId: string;
    readonly annotationId?: string;
}

/** The annotation ids a registry names (`ChartTypes.annotationId`), else `string`. */
export type AnnotationIdOf<T extends ChartTypes> = T extends {
    readonly annotationId: infer A extends string;
}
    ? A
    : string;

/**
 * The marks of a series drawn on two cartesian axes (it names both). A `"rule"` draws one segment
 * per point, from its `base` (its store's `fields.base`, else the value axis' zero) to its value:
 * a lollipop, a dumbbell, an error bar.
 */
export type CartesianSeriesKind = "line" | "area" | "scatter" | "bar" | "rule";

/**
 * The marks a series draws. A `"layout"` series is placed by the engine's own `ChartLayout`
 * (`createChartEngine({ layout })`) instead of two axes: it names none.
 */
export type SeriesKind = CartesianSeriesKind | "layout";

/** How an axis maps its values. */
export type ScaleKind = "linear" | "time" | "band" | "log";

/**
 * A series: what it is and which axes it uses. Its values live in the data store, not here. A
 * series a layout places (kind `"layout"`) has no axes: its axis ids are empty.
 */
export interface SeriesDescriptor<T extends ChartTypes = ChartTypes> {
    readonly id: T["seriesId"];
    readonly kind: SeriesKind;
    readonly xAxisId: T["axisId"];
    readonly yAxisId: T["axisId"];
    readonly hidden: boolean;
    /**
     * the stack a line, area or bar series piles in (a rule takes none): the series with the same name on the same
     * two axes (lines and areas together, bars among themselves), aligned by index; its offset
     * and order are its value axis'
     */
    readonly stack?: string;
    /** how a line or an area joins its points (default `"linear"`) */
    readonly curve?: Curve;
    /** a line or an area runs over its missing values (`NaN`) instead of breaking (default false) */
    readonly connectGaps?: boolean;
    /**
     * which way a bar grows (a rule stands); default: `"horizontal"` when its y axis is a band
     * axis and its x axis is not, else `"vertical"`. A horizontal bar's (a rule's) values are its
     * `x`, one per category. A line or an area runs along y and measures on x only when this says
     * `"horizontal"` (never inferred; its data sorted along y, `sorted: "y"`; not in a stack)
     */
    readonly orientation?: BarOrientation;
    /**
     * a sized scatter's (`fields.size`, a bubble chart) radius bounds in CSS pixels, `[min, max]`:
     * the chart's size scale (`√(size / max |size|)`, shared by its sized series) mapped to them;
     * default `[2, 24]`
     */
    readonly sizeRange?: readonly [number, number];
}

/** An axis: its dimension, its scale and the bounds zooming and panning stay within. */
export interface AxisDescriptor<T extends ChartTypes = ChartTypes> {
    readonly id: T["axisId"];
    readonly dimension: "x" | "y";
    readonly scale: ScaleKind;
    /** the full domain; when absent, the data's extent on this axis */
    readonly extent?: Range;
    /** the smallest zoomed span (default: a millionth of the extent) */
    readonly minSpan?: number;
    /** widen the unzoomed domain to tick steps */
    readonly nice?: boolean;
    /**
     * run against the axis' usual direction. Usually an x axis runs along the reading direction
     * (left to right, mirrored in a right-to-left page), a value y axis bottom-up, and a band y
     * axis top-down (the first category on top, the reading order of horizontal bars); reversed,
     * each runs the other way. Default false
     */
    readonly reversed?: boolean;
    /**
     * a time axis' own zone, when it is not the chart's (`ChartState.timeZone`): `"UTC"`, an
     * IANA name, or `"local"` (the host's zone)
     */
    readonly timeZone?: string;
    /**
     * a time axis' own first day of the week, when it is not the chart's (`ChartState.weekStart`):
     * ISO 8601, 1 (Monday) to 7 (Sunday)
     */
    readonly weekStart?: WeekStart;
    /**
     * a time axis' bars: each bar spans the calendar interval its `x` is in (`"month"`: from the
     * first of its month to the next first), on the axis' zone, laid out as a band axis' bars
     * (`bandPadding`, `barGap`, `barMode` apply). Without it a time axis draws no bars
     */
    readonly barInterval?: BarInterval;
    /**
     * a linear axis' ticks on another linear axis' gridlines: the id of an axis of the same
     * dimension, drawn first; this axis' domain, when not zoomed, widens to as many ticks on a
     * round step covering its data (a zoomed axis is not realigned; `nice` is not read)
     */
    readonly alignTicks?: T["axisId"];
    /**
     * about how many ticks the axis shows; default: from the plot's pixels (one per 80 px along
     * x, per 40 px along y, never under two). A band axis ticks every category
     */
    readonly tickCount?: number;
    /** a band axis' categories */
    readonly categories?: readonly string[];
    /** a band axis' bars: side by side (default) or stacked */
    readonly barMode?: "grouped" | "stacked";
    /** a band axis: the share of a step left empty between two bands, 0 to 1 (default 0.2) */
    readonly bandPadding?: number;
    /** a band axis: the space before the first band and after the last, in steps (default 0.1) */
    readonly bandPaddingOuter?: number;
    /** a band axis: where the bands sit in the space the outer padding leaves, 0 (start) to 1 (end); default 0.5 */
    readonly bandAlign?: number;
    /** a band axis: the share of a bar's slot left empty between bars side by side, 0 to 1 (default 0) */
    readonly barGap?: number;
    /**
     * a value axis: where the layers of the stacks measured on it start. `"diverging"` (default)
     * piles positive values up from zero and negative ones down; `"none"` is the running sum;
     * `"expand"` divides each index by its total (100 %); `"silhouette"` centres each index on
     * zero and `"wiggle"` moves the baseline for the least slope (streamgraphs)
     */
    readonly stackOffset?: StackOffset;
    /**
     * a value axis: its stacks' bottom series, the first (`"series"`, default) or the last
     * (`"reverse"`); `"inside-out"` puts the largest series in the middle
     */
    readonly stackOrder?: StackOrder;
}

/** A point of a series: its index in the series' data. */
export interface PointRef<T extends ChartTypes = ChartTypes> {
    readonly seriesId: T["seriesId"];
    readonly index: number;
}

/** How deep the keyboard's focus is: on the chart, on one of its series, or on a point. */
export type FocusLevel = "chart" | "series" | "point";

/**
 * Where the keyboard's focus is (`get("focus")`, and the result of every `focus.*` command): on
 * the chart (nothing inside it is focused), on a series, or on a point of a series. No element
 * holds it: it is model state, and the focus indicator and the announcements show it.
 */
export type ChartFocus<T extends ChartTypes = ChartTypes> =
    | { readonly level: "chart" }
    | { readonly level: "series"; readonly seriesId: T["seriesId"] }
    | {
          readonly level: "point";
          readonly seriesId: T["seriesId"];
          readonly index: number;
      };

/**
 * Where `focus.in` goes back to when the model remembers (`navigation.remember`): the series
 * the focus left, and the point it left in it.
 */
export interface FocusReturn<T extends ChartTypes = ChartTypes> {
    readonly seriesId: T["seriesId"];
    readonly index?: number;
}

/**
 * The zoomed domains, by axis id; an axis that is not zoomed is absent. Its keys are not typed
 * by the registry: read it with a typed id (`viewport[axisId]`).
 */
export interface Viewport {
    readonly [axisId: string]: Range;
}

/** A range on an axis, in the axis' units. */
export interface AxisRange<T extends ChartTypes = ChartTypes> {
    readonly axisId: T["axisId"];
    readonly range: Range;
}

/**
 * The brush: a range on one axis (a band across the plot), or on several (a rectangle: an x and
 * a y axis, and every other axis the app measures the same rectangle on). One range per axis.
 */
export interface Brush<T extends ChartTypes = ChartTypes> {
    readonly ranges: readonly AxisRange<T>[];
}

/** What an annotation marks: a value on an axis, a region, or a point. */
export type AnnotationKind = "line" | "band" | "point";

/**
 * A reference line: one value on one axis, drawn across the plot (a target, a threshold, an
 * event in time). On a band axis the value is a band place (band `i` starts at `i`), as a brush's.
 */
export interface LineAnnotation<T extends ChartTypes = ChartTypes> {
    readonly id: AnnotationIdOf<T>;
    readonly kind: "line";
    readonly axisId: T["axisId"];
    readonly value: number;
    /** the value counts in its axis' extent, as data does (default false) */
    readonly extent?: boolean;
}

/**
 * A band or a region: a range on one axis (a band across the plot) or on an x and a y axis (a
 * rectangle), one range per axis, as a brush's ranges.
 */
export interface BandAnnotation<T extends ChartTypes = ChartTypes> {
    readonly id: AnnotationIdOf<T>;
    readonly kind: "band";
    readonly ranges: readonly AxisRange<T>[];
    /** the ranges count in their axes' extents, as data does (default false) */
    readonly extent?: boolean;
}

/**
 * A point note: at values, one on an x axis and one on a y axis (by axis id; on a band axis a
 * category's index, drawn at its middle as a point is), or at a point of a series (`at`), which it
 * follows as the data changes.
 */
export type PointAnnotation<T extends ChartTypes = ChartTypes> =
    | {
          readonly id: AnnotationIdOf<T>;
          readonly kind: "point";
          /** the point's value on each axis it is placed by, by axis id */
          readonly values: { readonly [axisId: string]: number };
          /** the values count in their axes' extents, as data does (default false) */
          readonly extent?: boolean;
      }
    | {
          readonly id: AnnotationIdOf<T>;
          readonly kind: "point";
          readonly at: PointRef<T>;
          /** ignored: the point is the series' own data, already in its axes' extents */
          readonly extent?: boolean;
      };

/**
 * An annotation: a reference line, a band or region, or a point note. Ids only: its label, its
 * look and its words are the app's (the `Chart.Annotation` part draws its shape).
 */
export type Annotation<T extends ChartTypes = ChartTypes> =
    | LineAnnotation<T>
    | BandAnnotation<T>
    | PointAnnotation<T>;

/** An annotation as a document writes it: the same as the model holds it. */
export type AnnotationJson<T extends ChartTypes = ChartTypes> = Annotation<T>;

/** The model's state: plain, frozen, JSON-shaped. */
export interface ChartState<T extends ChartTypes = ChartTypes> {
    readonly version: 1;
    /**
     * the chart's time zone: where its time axes put midnight, and what `@fragiola/charts/format`
     * writes dates in. An IANA name, `"UTC"` or `"local"`; absent: the host's zone
     * (`get("time-zone")` resolves it)
     */
    readonly timeZone?: string;
    /**
     * the day the chart's weeks start on (its time axes' weekly ticks, a `"week"` bar), ISO 8601:
     * 1 (Monday) to 7 (Sunday); absent: Monday
     */
    readonly weekStart?: WeekStart;
    readonly axes: readonly AxisDescriptor<T>[];
    readonly series: readonly SeriesDescriptor<T>[];
    readonly viewport: Viewport;
    /**
     * the zoomed axes whose domain follows the end of their extent as it grows (a stream): a
     * viewport command that brings an axis' domain to the end of its extent adds it, one that
     * moves it away removes it, and `viewport.follow` sets it. Absent: none. An axis that is not
     * zoomed shows its whole extent, so it follows without being listed
     */
    readonly follow?: readonly T["axisId"][];
    readonly brush: Brush<T> | null;
    readonly selection: readonly PointRef<T>[];
    /** the focused point: the focus at the point level */
    readonly focusedPoint: PointRef<T> | null;
    /** the focused series: the focus at the series level (absent at the other levels) */
    readonly focusedSeriesId?: T["seriesId"];
    /** where `focus.in` returns to; kept only by a model that remembers (`navigation.remember`) */
    readonly focusReturn?: FocusReturn<T>;
    /** the annotations, in drawing order; absent: none */
    readonly annotations?: readonly Annotation<T>[];
}

/**
 * The `id` of an entry a document writes: optional while the registry's ids are any `string`
 * (the model names the entry), required when the registry names them (a literal union), since a
 * name the model makes up could not be one of them. Types only: the JSON Schemas leave it
 * optional, and a document without it loads as before.
 */
export type JsonIdField<Id extends string> = string extends Id
    ? { readonly id?: Id }
    : { readonly id: Id };

/**
 * An axis as a document writes it: its id may be left to the model, unless the registry names
 * the axis ids (`JsonIdField`).
 */
export type AxisJson<T extends ChartTypes = ChartTypes> = Omit<
    AxisDescriptor<T>,
    "id"
> &
    JsonIdField<T["axisId"]>;

/**
 * A series as a document writes it: its hidden flag may be left out, and its id too unless the
 * registry names the series ids (`JsonIdField`).
 */
export type SeriesJson<T extends ChartTypes = ChartTypes> = Omit<
    SeriesDescriptor<T>,
    "id" | "hidden" | "xAxisId" | "yAxisId"
> &
    JsonIdField<T["seriesId"]> & {
        readonly hidden?: boolean;
        /** required for a cartesian kind; a `"layout"` series names none */
        readonly xAxisId?: T["axisId"];
        readonly yAxisId?: T["axisId"];
    };

/** The document a model loads (`version: 1`); every field but the axes and series is optional. */
export interface ChartDocument<T extends ChartTypes = ChartTypes> {
    readonly version: 1;
    /** the chart's time zone (an IANA name, `"UTC"` or `"local"`); absent: the host's zone */
    readonly timeZone?: string;
    /** the day the chart's weeks start on, ISO 8601: 1 (Monday) to 7 (Sunday); absent: Monday */
    readonly weekStart?: WeekStart;
    readonly axes: readonly AxisJson<T>[];
    readonly series: readonly SeriesJson<T>[];
    readonly viewport?: Viewport;
    /** the zoomed axes whose domain follows the end of their extent (`ChartState.follow`) */
    readonly follow?: readonly T["axisId"][];
    readonly brush?: Brush<T> | null;
    readonly selection?: readonly PointRef<T>[];
    readonly focusedPoint?: PointRef<T> | null;
    /** the focused series (`ChartState.focusedSeriesId`); a focused point wins over it */
    readonly focusedSeriesId?: T["seriesId"];
    readonly focusReturn?: FocusReturn<T>;
    /** reference lines, bands, regions and point notes, in drawing order */
    readonly annotations?: readonly AnnotationJson<T>[];
}
