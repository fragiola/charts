import type { Curve } from "../curve/curve.ts";
import type { Range } from "../scale/range.ts";
import type { StackOffset, StackOrder } from "../stack/stack-series.ts";
import type { BarOrientation } from "./bar-orientation.ts";

/** The marks of a series drawn on two cartesian axes (it names both). */
export type CartesianSeriesKind =
    | "line"
    | "area"
    | "scatter"
    | "bar"
    | "histogram"
    | "box"
    | "violin"
    | "candlestick"
    | "ohlc"
    | "heatmap";

/**
 * The marks of a series a layout places (a coordinate system other than two axes, or an
 * algorithm over the data): polar, hierarchy, flow and network, calendar, geographic and 3D.
 * Such a series names no axes.
 */
export type LayoutSeriesKind =
    | "pie"
    | "radar"
    | "gauge"
    | "polar-bar"
    | "treemap"
    | "sunburst"
    | "icicle"
    | "node"
    | "link"
    | "calendar"
    | "region"
    | "geo-point"
    | "scatter-3d"
    | "surface";

/** The marks a series draws. */
export type SeriesKind = CartesianSeriesKind | LayoutSeriesKind;

/** How an axis maps its values. */
export type ScaleKind = "linear" | "time" | "band" | "log";

/**
 * A series: what it is and which axes it uses. Its values live in the data store, not here. A
 * series a layout places (`LayoutSeriesKind`) has no axes: its axis ids are empty.
 */
export interface SeriesDescriptor {
    readonly id: string;
    readonly kind: SeriesKind;
    readonly xAxisId: string;
    readonly yAxisId: string;
    readonly hidden: boolean;
    /**
     * the stack a line, area or bar series piles in: the series with the same name on the same
     * two axes (lines and areas together, bars among themselves), aligned by index; its offset
     * and order are its value axis'
     */
    readonly stack?: string;
    /** how a line or an area joins its points (default `"linear"`) */
    readonly curve?: Curve;
    /** a line or an area runs over its missing values (`NaN`) instead of breaking (default false) */
    readonly connectGaps?: boolean;
    /**
     * which way a bar grows; default: `"horizontal"` when its y axis is a band axis and its x
     * axis is not, else `"vertical"`. A horizontal bar's values are its `x`, one per category
     */
    readonly orientation?: BarOrientation;
}

/** An axis: its dimension, its scale and the bounds zooming and panning stay within. */
export interface AxisDescriptor {
    readonly id: string;
    readonly dimension: "x" | "y";
    readonly scale: ScaleKind;
    /** the full domain; when absent, the data's extent on this axis */
    readonly extent?: Range;
    /** the smallest zoomed span (default: a millionth of the extent) */
    readonly minSpan?: number;
    /** widen the unzoomed domain to tick steps */
    readonly nice?: boolean;
    /**
     * a time axis' own zone, when it is not the chart's (`ChartState.timeZone`): `"UTC"`, an
     * IANA name, or `"local"` (the host's zone)
     */
    readonly timeZone?: string;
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
     * `"expand"` divides each index by its total (100 %)
     */
    readonly stackOffset?: StackOffset;
    /** a value axis: its stacks' bottom series, the first (`"series"`, default) or the last (`"reverse"`) */
    readonly stackOrder?: StackOrder;
}

/** A point of a series: its index in the series' data. */
export interface PointRef {
    readonly seriesId: string;
    readonly index: number;
}

/** The zoomed domains, by axis id; an axis that is not zoomed is absent. */
export interface Viewport {
    readonly [axisId: string]: Range;
}

/** A brushed range on an axis. */
export interface Brush {
    readonly axisId: string;
    readonly range: Range;
}

/** A graph node the app pinned (or is dragging): its position in the layout's own space. */
export interface PinnedNode extends PointRef {
    readonly x: number;
    readonly y: number;
}

/**
 * An orbit camera around a target (3D): angles in radians, `yaw` around the vertical axis,
 * `pitch` above the horizon, `distance` from the target in the scene's units.
 */
export interface Camera {
    readonly yaw: number;
    readonly pitch: number;
    readonly distance: number;
    readonly target: readonly [number, number, number];
}

/** The model's state: plain, frozen, JSON-shaped. */
export interface ChartState {
    readonly version: 1;
    /**
     * the chart's time zone: where its time axes put midnight, and what `@fragiola/charts/format`
     * writes dates in. An IANA name, `"UTC"` or `"local"`; absent: the host's zone
     * (`get("time-zone")` resolves it)
     */
    readonly timeZone?: string;
    readonly axes: readonly AxisDescriptor[];
    readonly series: readonly SeriesDescriptor[];
    readonly viewport: Viewport;
    /**
     * the zoomed axes whose domain follows the end of their extent as it grows (a stream): a
     * viewport command that brings an axis' domain to the end of its extent adds it, one that
     * moves it away removes it, and `viewport.follow` sets it. Absent: none. An axis that is not
     * zoomed shows its whole extent, so it follows without being listed
     */
    readonly follow?: readonly string[];
    readonly brush: Brush | null;
    readonly selection: readonly PointRef[];
    readonly focusedPoint: PointRef | null;
    /** polar: the slices pulled out of their pie (`slice.explode`); absent: none */
    readonly exploded?: readonly PointRef[];
    /** hierarchy: the node shown as the root (`hierarchy.drill`); absent or null: the whole tree */
    readonly drill?: PointRef | null;
    /** network: the nodes pinned to a position (`node.pin`); absent: none */
    readonly pinned?: readonly PinnedNode[];
    /** 3D: the orbit camera (`camera.*`); absent: the layout's default view */
    readonly camera?: Camera;
}

/** The document a model loads (`version: 1`); every field but the axes and series is optional. */
export interface ChartDocument {
    readonly version: 1;
    /** the chart's time zone (an IANA name, `"UTC"` or `"local"`); absent: the host's zone */
    readonly timeZone?: string;
    readonly axes: readonly (Omit<AxisDescriptor, "id"> & {
        readonly id?: string;
    })[];
    readonly series: readonly (Omit<
        SeriesDescriptor,
        "id" | "hidden" | "xAxisId" | "yAxisId"
    > & {
        readonly id?: string;
        readonly hidden?: boolean;
        /** required for a cartesian kind; a layout's kind names none */
        readonly xAxisId?: string;
        readonly yAxisId?: string;
    })[];
    readonly viewport?: Viewport;
    /** the zoomed axes whose domain follows the end of their extent (`ChartState.follow`) */
    readonly follow?: readonly string[];
    readonly brush?: Brush | null;
    readonly selection?: readonly PointRef[];
    readonly focusedPoint?: PointRef | null;
    readonly exploded?: readonly PointRef[];
    readonly drill?: PointRef | null;
    readonly pinned?: readonly PinnedNode[];
    readonly camera?: Camera;
}
