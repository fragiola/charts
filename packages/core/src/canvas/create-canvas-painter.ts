// The canvas renderer: a second renderer of the engine's view (AGENTS.md rule 1). It draws the
// view's marks (lines, areas, scatter points, bars) to a 2D context in the view's own CSS pixel
// coordinates, so they land where the SVG renderer would draw them. Everything interactive or
// textual (axes, crosshair, tooltip, hovered and selected points, focus) stays in the SVG/DOM
// layer over it. Framework-free: the painter subscribes to the engine itself and never waits for
// a framework render. The look comes from tokens (CSS custom properties, `read-chart-tokens.ts`),
// read on a theme change only, or from the app's paint function.
//
// Its frame pipeline (docs/decisions.md, Epic C): during a zoom or pan gesture a step is first
// drawn as the last exact frame scaled and moved (the preview: one `drawImage`, exact in position
// for linear and time axes), and painted exactly again when the preview drifts too far or two
// frames after the gesture's last step; dense square points are aggregated per device pixel
// (level of detail) and round ones stamped from a mask; downsampled lines are filled as their
// per-column envelope instead of stroked. A zoom step of a view of such lines alone re-stamps the
// last exact frame's ink columns under the step's transform instead of stretching its pixels
// (Issue #13): the stroke keeps its width and no column of ink is dropped.
//
// Bars are traced from their buffers, snapped to device pixels, one path per series
// (`trace-bars.ts`). The backing store takes the canvas' own device size where the browser tells
// it (fractional ratios), and a resize never shows an empty canvas.
//
// A big scatter (Epic E, F) takes its own path: exact frames painted a chunk at a time, gesture
// steps drawn from real points through the scatter index (`gesture-scatter.ts`), and the exact
// frame blended in when the gesture rests. A view with scatter points never previews a picture
// scaled up: a point would grow past its size (Epic F).
import type { CommandResult } from "../commands/command-types.ts";
import { type AreaBase, traceArea } from "../curve/trace-area.ts";
import { type TraceOptions, traceLine } from "../curve/trace-line.ts";
import type { ChartData } from "../data/create-chart-data.ts";
import type { DensityGrid } from "../density/density-grid.ts";
import type { ChartEngine } from "../engine/chart-engine.ts";
import type {
    ChartView,
    PlotRect,
    SeriesView,
} from "../engine/engine-types.ts";
import {
    type BackingStore,
    backingStore,
    type DeviceSize,
} from "../geometry/backing-store.ts";
import type { BarRect } from "../geometry/bar-rects.ts";
import { type PointShape, tracePointShape } from "../geometry/point-shape.ts";
import { traceRules } from "../geometry/rule-segments.ts";
import type { SeriesKind } from "../model/chart-types.ts";
import type { ChartModel } from "../model/create-chart-model.ts";
import { type AxisLine, axisLine } from "./axis-line.ts";
import {
    type CanvasHost,
    canvasHostOf,
    type OffPageCanvas,
    snapshotOf,
} from "./canvas-host.ts";
import {
    createStepCache,
    type ScatterStep,
    scatterStep,
} from "./gesture-scatter.ts";
import {
    CHUNK_BUDGET_MS,
    createPyramidCache,
    PROGRESSIVE_POINTS,
    type ProgressiveFrame,
    planScatter,
    pyramidFrame,
    type ScatterPlan,
    startProgressiveFrame,
} from "./progressive-scatter.ts";
import {
    parseCanvasColor,
    type RasterRegion,
    type Rgba,
    rasterDensity,
} from "./raster-points.ts";
import { rasterScatterLayers } from "./raster-scatter-layers.ts";
import {
    type ChartTokens,
    INHERITED_COLOR,
    readChartTokens,
    type SeriesTokens,
} from "./read-chart-tokens.ts";
import { traceBars } from "./trace-bars.ts";

/** A series' marks as the painter hands them to a paint function, in CSS pixels. */
export interface PaintMark {
    readonly seriesId: string;
    readonly kind: SeriesKind;
    /** the drawn points' pixels, interleaved `[x0, y0, ...]` (`NaN` y: a gap) */
    readonly points: Float32Array;
    readonly length: number;
    /**
     * a bar series' rectangles, in CSS pixels as the engine places them (made when first read:
     * token mode draws from `series.buffers` and never reads them)
     */
    readonly bars: readonly BarRect[];
    /**
     * the y of the value axis' zero (clamped to its domain): an area's base when it is flat
     */
    readonly baseline: number;
    /**
     * an area's lower edge: `baseline`, or a stacked or ranged area's own points (the top of
     * the layer below, its `base`); what `traceArea` closes the area on. A rule's base ends, one
     * per point
     */
    readonly base: AreaBase;
    /** the series as the engine computed it */
    readonly series: SeriesView;
}

/** What a paint function knows besides the mark. */
export interface PaintState {
    /** the series' tokens (token mode's look; a paint function may ignore them) */
    readonly tokens: SeriesTokens;
    /** the chart's tokens */
    readonly chartTokens: ChartTokens;
    /** a point of this series is selected */
    readonly selected: boolean;
    /** some point of the chart is selected */
    readonly selecting: boolean;
    readonly plot: PlotRect;
    /** device pixels per CSS pixel */
    readonly pixelRatio: number;
    /**
     * device pixels per CSS pixel on each axis, as the canvas' backing store has them (the ratio,
     * corrected for the store's whole pixels): what a crisp edge is snapped with
     */
    readonly scaleX: number;
    readonly scaleY: number;
}

/**
 * Draws one series. The context is already in CSS pixels, clipped to the plot, and saved and
 * restored around the call: set any style, draw, and return.
 */
export type PaintFunction = (
    context: CanvasRenderingContext2D,
    mark: PaintMark,
    state: PaintState,
) => void;

/** What the last paints cost (a report for the perf harness, never a gate). */
export interface PaintStats {
    /** the last paint (exact or preview), ms */
    readonly paintMs: number;
    /** points of the last exact paint written as pixels (token mode's scatter points) */
    readonly rasterPoints: number;
    /** device pixels the last exact paint's level of detail drew points in (0: none) */
    readonly densityCells: number;
    /** the last token read, ms */
    readonly tokenMs: number;
    /** paints, previews included */
    readonly paints: number;
    /** paints that were previews (the last exact frame transformed, or a pyramid frame) */
    readonly previews: number;
    /** previews that re-stamped the last exact frame's line ink instead of stretching its pixels */
    readonly restamps: number;
    /** previews drawn from the density pyramid (big scatter) */
    readonly pyramidFrames: number;
    /** gesture steps that drew every point in view, exactly (big scatter) */
    readonly exactSteps: number;
    /** gesture steps that drew a uniform sample of the points in view */
    readonly sampledSteps: number;
    /** gesture steps taken before the scatter index was ready: the last picture moved, or a pyramid frame */
    readonly fallbackSteps: number;
    /** points the last exact or sampled step went through */
    readonly stepPoints: number;
    /** points every exact and sampled step went through, together */
    readonly stepPointsTotal: number;
    /** the last step's sample level (0: every point; k: about one point in 2^k) */
    readonly sampleLevel: number;
    /** the points a step may draw (its budget) */
    readonly stepBudget: number;
    /** the scatter index and its sample order are ready: steps draw real points */
    readonly stepsReady: boolean;
    /** the exact frame is blending in over the gesture's last step */
    readonly blending: boolean;
    /** exact frames that blended in */
    readonly blends: number;
    /** the last paint was a preview */
    readonly previewing: boolean;
    /** an exact frame is being painted a chunk at a time (big scatter) */
    readonly pending: boolean;
    readonly tokenReads: number;
}

/** The canvas the painter draws on (an `HTMLCanvasElement`, or a stand-in in tests). */
export type PainterCanvas = Element & {
    width: number;
    height: number;
    getContext(type: "2d"): CanvasRenderingContext2D | null;
};

export interface CanvasPainterOptions {
    readonly engine: ChartEngine;
    readonly model: ChartModel;
    readonly canvas: PainterCanvas;
    /** default: the canvas' window */
    readonly host?: CanvasHost;
    /** paint function mode; default: token mode (`paintMark`) */
    readonly paint?: PaintFunction;
    /** only the series of these kinds (the others drawn in SVG); default: every series */
    readonly kind?: SeriesKind | readonly SeriesKind[];
    /**
     * During a zoom or pan gesture, draw each step as the last exact frame transformed and paint
     * exactly when it drifts or the gesture rests (needs `host.createCanvas`); default true.
     */
    readonly preview?: boolean;
    /**
     * Token mode: when opaque square points outnumber the plot's device pixels, aggregate them per
     * pixel and paint the pixels (the same picture); default true.
     */
    readonly levelOfDetail?: boolean;
    /**
     * The chart's data store. With it, token mode paints big scatter series progressively (Epic
     * E): the exact frame a chunk of points at a time across frames, from the stored values; a
     * gesture step is the last picture transformed (as `preview`) while it stays close, and past
     * that a frame from a density pyramid built in idle time, which then becomes the picture.
     */
    readonly data?: ChartData;
    /**
     * From how many points (every series opaque squares of one size) the progressive path is
     * taken; default 2 000 000; `false`: never. Needs `data`.
     */
    readonly progressive?: number | false;
    /**
     * The points a gesture step of a dense scatter may draw. By default, what the steps
     * go through in half the exact frame's per-frame budget (`CHUNK_BUDGET_MS`), as measured.
     */
    readonly stepPoints?: number;
}

const NONE_UNSUPPORTED: readonly never[] = [];

/** Every `painter.get` key and its value. */
export interface PainterGetMap {
    tokens: ChartTokens;
    "paint-stats": PaintStats;
    /**
     * the series it cannot draw: always empty (it draws every series of its kinds whole). Here so
     * the three series painters answer the same keys
     */
    unsupported: readonly never[];
}

/**
 * Every `painter.run` action and its payload: repaint now, read the tokens again first, or switch
 * between token mode (no `paint`) and paint function mode.
 */
export interface PainterActionMap {
    repaint: undefined;
    "refresh-tokens": undefined;
    "set-paint": { readonly paint?: PaintFunction | undefined };
}

export type PainterAction = keyof PainterActionMap;

export interface CanvasPainter {
    get<K extends keyof PainterGetMap>(key: K): PainterGetMap[K];
    run<A extends PainterAction>(
        ...args: PainterActionMap[A] extends undefined
            ? [action: A, payload?: undefined]
            : [action: A, payload: PainterActionMap[A]]
    ): CommandResult<null>;
    /**
     * The canvas' picture as it is now, a change not drawn yet drawn first (for
     * `@fragiola/charts/export`); rejects when the host has no `createImageBitmap`.
     */
    snapshot(): Promise<ImageBitmap>;
    /** stops listening and leaves the canvas as it is */
    destroy(): void;
}

/**
 * The highest point (least y) a segment stroked `r` wide with round ends and joins reaches over
 * the columns `[a, b]`: `+Infinity` when it does not reach them. The stroke is the segment's
 * capsule; its top over a band beside the columns is convex in the distance, so its least value
 * is at the stationary point clamped to the band.
 */
function capsuleTop(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    a: number,
    b: number,
    r: number,
): number {
    if (x1 < a - r || x0 > b + r) return Number.POSITIVE_INFINITY;
    const slope = x1 > x0 ? (y1 - y0) / (x1 - x0) : 0;
    const yAt = (x: number) =>
        x1 > x0 ? y0 + slope * (x - x0) : Math.min(y0, y1);
    let best = Number.POSITIVE_INFINITY;
    const from = Math.max(a, x0);
    const to = Math.min(b, x1);
    if (from <= to) best = Math.min(yAt(from), yAt(to)) - r;
    // beside the columns, at a distance d from their edge: y(edge ± d) − √(r² − d²)
    const band = (lo: number, hi: number, edge: number, side: number) => {
        if (lo > hi) return;
        const near = side < 0 ? edge - hi : lo - edge;
        const far = side < 0 ? edge - lo : hi - edge;
        const k = side * slope;
        const stationary = k < 0 ? (-k * r) / Math.sqrt(1 + k * k) : 0;
        const d = Math.min(far, Math.max(near, stationary));
        const top =
            yAt(edge + side * d) - Math.sqrt(Math.max(0, r * r - d * d));
        if (top < best) best = top;
    };
    band(Math.max(a - r, x0), Math.min(a, x1), a, -1);
    band(Math.max(b, x0), Math.min(b + r, x1), b, 1);
    return best;
}

/** Sample columns per device pixel column of a line's envelope (its anti-aliasing across). */
const ENVELOPE_SAMPLES = 2;

/**
 * A downsampled line as the ink its stroke leaves, to be filled: in each device pixel column, the
 * stretches the stroke covers along the column's centre line (each segment as a capsule of the
 * line width: round ends and joins, as the SVG renderer strokes it), merged where they overlap and
 * traced as rectangles one device pixel wide. The
 * same ink as stroking the min-max zigzag, for a fraction of the cost: a wide stroke of thousands
 * of joins is the canvas' most expensive path to rasterize, on the main thread.
 */
function traceEnvelope(
    context: CanvasRenderingContext2D,
    points: Float32Array,
    length: number,
    halfWidth: number,
    ratio: number,
    /** takes each stretch as `column, top, bottom` (the ink a preview re-stamps) */
    spans?: number[],
): void {
    const unit = 1 / (ratio * ENVELOPE_SAMPLES);
    const r = halfWidth;
    /** per column (by index), the stretch still growing: its top and bottom */
    const tops = new Map<number, number>();
    const bottoms = new Map<number, number>();
    const emit = (k: number) => {
        const top = tops.get(k) as number;
        const bottom = bottoms.get(k) as number;
        context.rect(k * unit, top, unit, bottom - top);
        spans?.push(k, top, bottom);
    };
    /** Adds one segment's capsule to the columns it reaches. */
    const add = (x0: number, y0: number, x1: number, y1: number) => {
        const [ax, ay, bx, by] = x0 <= x1 ? [x0, y0, x1, y1] : [x1, y1, x0, y0];
        const from = Math.floor((ax - r) / unit);
        const to = Math.floor((bx + r) / unit);
        for (let k = from; k <= to; k++) {
            // the stroke along the column's centre line: what a pixel centre there samples
            const centre = (k + 0.5) * unit;
            const top = capsuleTop(ax, ay, bx, by, centre, centre, r);
            if (!Number.isFinite(top)) continue;
            const bottom = -capsuleTop(ax, -ay, bx, -by, centre, centre, r);
            const openTop = tops.get(k);
            const openBottom = bottoms.get(k);
            if (
                openTop === undefined ||
                openBottom === undefined ||
                top > openBottom ||
                bottom < openTop
            ) {
                // a stretch apart from the open one: the open one is done
                if (openTop !== undefined) emit(k);
                tops.set(k, top);
                bottoms.set(k, bottom);
            } else {
                if (top < openTop) tops.set(k, top);
                if (bottom > openBottom) bottoms.set(k, bottom);
            }
        }
        // columns left behind are done
        for (const k of tops.keys()) {
            if (k >= from) continue;
            emit(k);
            tops.delete(k);
            bottoms.delete(k);
        }
    };
    let previousX = Number.NaN;
    let previousY = Number.NaN;
    for (let i = 0; i < length; i++) {
        const x = points[i * 2] as number;
        const y = points[i * 2 + 1] as number;
        if (Number.isNaN(x) || Number.isNaN(y)) {
            previousX = previousY = Number.NaN;
            continue;
        }
        if (Number.isNaN(previousX)) add(x, y, x, y);
        else add(previousX, previousY, x, y);
        previousX = x;
        previousY = y;
    }
    for (const k of tops.keys()) emit(k);
}

/** How a mark's line is traced: its curve (straight when downsampled) and its gaps. */
function traceOf(mark: PaintMark): TraceOptions {
    return {
        curve: mark.series.downsampled ? "linear" : mark.series.curve,
        connectGaps: mark.series.connectGaps,
        // a horizontal line or area runs along y
        ...(mark.series.orientation === "horizontal"
            ? { along: "y" as const }
            : {}),
    };
}

/** A line's ink as the last exact frame filled it: what a zoom step re-stamps. */
interface LineInk {
    readonly color: string | CanvasGradient | CanvasPattern;
    readonly alpha: number;
    /** half the line's width, CSS pixels */
    readonly r: number;
    /** a column's width, CSS pixels */
    readonly unit: number;
    /** `column, top, bottom` per stretch */
    readonly spans: number[];
}

/**
 * The ink of the paint under way, for the painter that asked: a list while every mark so far was
 * a line filled as its envelope, null once one was not (its picture cannot be re-stamped).
 */
let recording: LineInk[] | null | undefined;

/**
 * Strokes a line, or fills its envelope when it is downsampled (`traceEnvelope`). A dashed line
 * (the `dash` token) is always stroked: an envelope has no length to dash along.
 */
function drawLine(
    context: CanvasRenderingContext2D,
    mark: PaintMark,
    lineWidth: number,
    scaleX: number,
    dash: readonly number[],
): void {
    context.beginPath();
    if (dash.length > 0) {
        if (recording) recording = null;
        traceLine(context, mark.points, mark.length, traceOf(mark));
        context.setLineDash(dash as number[]);
        context.stroke();
        context.setLineDash([]);
        return;
    }
    // (a line that runs over its gaps is stroked: the envelope breaks at them; so is a
    // horizontal one: the envelope fills pixel columns)
    if (
        mark.series.downsampled &&
        !mark.series.connectGaps &&
        mark.series.orientation !== "horizontal"
    ) {
        const spans: number[] | undefined = recording ? [] : undefined;
        traceEnvelope(
            context,
            mark.points,
            mark.length,
            lineWidth / 2,
            scaleX,
            spans,
        );
        context.fill();
        if (spans && mark.kind === "line") {
            recording?.push({
                color: context.fillStyle,
                alpha: context.globalAlpha,
                r: lineWidth / 2,
                unit: 1 / (scaleX * ENVELOPE_SAMPLES),
                spans,
            });
        } else if (recording) {
            recording = null;
        }
        return;
    }
    if (recording) recording = null;
    traceLine(context, mark.points, mark.length, traceOf(mark));
    context.stroke();
}

/**
 * Re-stamps a line's ink under a preview's transform: each stretch on the device pixel columns
 * its own maps to (at least one, so a zoom out drops no ink and a zoom in leaves no hole), its
 * ends moved with the transform and its caps kept, so the stroke keeps its width. Stretches that
 * land on the same columns and touch are one rectangle: at most about one per device pixel
 * column, which is what keeps a step cheap.
 *
 * An opaque colour fills each rectangle on its own (thousands of plain rectangles on whole pixel
 * columns cost the context far less than one path of them); a translucent one fills them as one
 * path, once, so no pixel is blended twice.
 */
function restampInk(
    context: CanvasRenderingContext2D,
    ink: LineInk,
    transform: PreviewTransform,
    /** nothing shows through its colour: its rectangles are filled one by one, no path built */
    opaque: boolean,
): void {
    const { unit, r, spans } = ink;
    const { sx, tx, sy, ty } = transform;
    // a device pixel column, CSS pixels
    const column = unit * ENVELOPE_SAMPLES;
    if (!opaque) context.beginPath();
    /** device columns a sample column covers (one, until the zoom doubles it) */
    const wide = Math.max(1, Math.ceil(sx / ENVELOPE_SAMPLES - 0.5));
    // the rectangle still growing: its columns, its top and bottom
    let from = 0;
    let to = 0;
    let top = 0;
    let bottom = 0;
    let open = false;
    const emit = () => {
        const x = from * column;
        const width = (to - from) * column;
        if (opaque) context.fillRect(x, top, width, bottom - top);
        else context.rect(x, top, width, bottom - top);
    };
    for (let i = 0; i + 2 < spans.length; i += 3) {
        const k = spans[i] as number;
        // the device column its middle lands in, and as many more as the zoom widens it by
        const a = Math.floor((sx * (k + 0.5) * unit + tx) / column);
        const b = a + wide;
        // the stretch between its caps scales; the caps do not
        const y0 = spans[i + 1] as number;
        const y1 = spans[i + 2] as number;
        const inner = Math.max(0, y1 - y0 - 2 * r);
        const cap = (y1 - y0 - inner) / 2;
        const start = sy * (y0 + cap) + ty - cap;
        const end = start + sy * inner + 2 * cap;
        if (open && a === from && b === to && start <= bottom && end >= top) {
            if (start < top) top = start;
            if (end > bottom) bottom = end;
            continue;
        }
        if (open) emit();
        from = a;
        to = b;
        top = start;
        bottom = end;
        open = true;
    }
    if (open) emit();
    if (!opaque) context.fill();
}

/** Fills a point of `size` CSS pixels (none at 0) in `shape` at each of `length` points. */
function fillPoints(
    context: CanvasRenderingContext2D,
    points: ArrayLike<number>,
    length: number,
    size: number,
    shape: PointShape,
): void {
    if (!(size > 0)) return;
    const half = size / 2;
    context.beginPath();
    for (let i = 0; i < length; i++) {
        const x = points[i * 2] as number;
        const y = points[i * 2 + 1] as number;
        if (!Number.isFinite(x + y)) continue;
        if (shape === "circle") {
            context.moveTo(x + half, y);
            context.arc(x, y, half, 0, Math.PI * 2);
        } else if (shape === "square") {
            context.rect(x - half, y - half, size, size);
        } else {
            tracePointShape(context, shape, x, y, size);
        }
    }
    context.fill();
}

/**
 * A sized scatter's points (bubbles, Issue #59): each its own radius in CSS pixels, `radii[i]`
 * (0: no point), in the series' point shape as wide as twice its radius.
 */
function fillSizedPoints(
    context: CanvasRenderingContext2D,
    points: ArrayLike<number>,
    length: number,
    radii: ArrayLike<number>,
    shape: PointShape,
): void {
    context.beginPath();
    for (let i = 0; i < length; i++) {
        const x = points[i * 2] as number;
        const y = points[i * 2 + 1] as number;
        const r = radii[i] as number;
        if (!Number.isFinite(x + y) || !(r > 0)) continue;
        if (shape === "circle") {
            context.moveTo(x + r, y);
            context.arc(x, y, r, 0, Math.PI * 2);
        } else if (shape === "square") {
            context.rect(x - r, y - r, r * 2, r * 2);
        } else {
            tracePointShape(context, shape, x, y, r * 2);
        }
    }
    context.fill();
}

/** Token mode: draws a mark with its series' tokens. */
export function paintMark(
    context: CanvasRenderingContext2D,
    mark: PaintMark,
    state: PaintState,
): void {
    const { tokens } = state;
    // only a line's ink is re-stamped by a preview
    if (recording && mark.kind !== "line") recording = null;
    if (state.selecting && !state.selected) {
        context.globalAlpha = state.chartTokens.unselectedOpacity;
    }
    // a colour the context refuses (not a colour it knows) leaves the one set before it: the
    // canvas element's own, as an SVG mark whose colour is invalid inherits it, never the last
    // series' colour
    context.fillStyle = INHERITED_COLOR;
    context.fillStyle = tokens.color;
    context.strokeStyle = context.fillStyle;
    context.lineWidth = tokens.lineWidth;
    context.lineJoin = "round";
    context.lineCap = "round";
    switch (mark.kind) {
        case "line":
            drawLine(
                context,
                mark,
                tokens.lineWidth,
                state.scaleX,
                tokens.dash,
            );
            return;
        case "area": {
            const alpha = context.globalAlpha;
            context.globalAlpha = alpha * tokens.areaOpacity;
            context.beginPath();
            traceArea(
                context,
                mark.points,
                mark.length,
                mark.base,
                traceOf(mark),
            );
            context.fill();
            context.globalAlpha = alpha;
            drawLine(
                context,
                mark,
                tokens.lineWidth,
                state.scaleX,
                tokens.dash,
            );
            return;
        }
        case "scatter":
            if (mark.series.sizeRange && mark.series.radii) {
                fillSizedPoints(
                    context,
                    mark.points,
                    mark.length,
                    mark.series.radii,
                    tokens.pointShape,
                );
                return;
            }
            fillPoints(
                context,
                mark.points,
                mark.length,
                tokens.pointSize,
                tokens.pointShape,
            );
            return;
        case "rule": {
            // the stems (and their caps), then a head at each end that has a size
            if (typeof mark.base === "number") return;
            context.beginPath();
            traceRules(
                context,
                mark.points,
                mark.base.points,
                mark.length,
                tokens.cap,
                mark.series.orientation ?? "vertical",
            );
            context.stroke();
            fillPoints(
                context,
                mark.points,
                mark.length,
                tokens.valuePointSize,
                tokens.pointShape,
            );
            fillPoints(
                context,
                mark.base.points,
                mark.base.length,
                tokens.basePointSize,
                tokens.pointShape,
            );
            return;
        }
        case "bar":
            // one path from the series' buffers, its edges on device pixels
            context.globalAlpha *= tokens.barOpacity;
            context.beginPath();
            traceBars(context, mark.series.buffers, mark.series.transform, {
                scaleX: state.scaleX,
                scaleY: state.scaleY,
                clip: state.plot,
                radius: tokens.barRadius,
            });
            context.fill();
            return;
    }
}

/** The y of zero on a series' value axis, clamped to its domain (an area's base). */
function baselineOf(view: ChartView, series: SeriesView): number {
    const axis = view.axisBy[series.yAxisId];
    if (!axis || axis.scale.kind === "band")
        return view.plot.y + view.plot.height;
    const [d0, d1] = axis.domain;
    return axis.scale.map(
        Math.min(Math.max(0, Math.min(d0, d1)), Math.max(d0, d1)),
    );
}

const NOTHING_RASTERED: ReadonlySet<string> = new Set();

/** Normalized and parsed series colours, per tokens object (read once per theme). */
const parsedColors = new WeakMap<ChartTokens, Map<string, Rgba | null>>();

function colorOf(
    context: CanvasRenderingContext2D,
    tokens: ChartTokens,
    seriesId: string,
    host?: CanvasHost,
): Rgba | undefined {
    let colors = parsedColors.get(tokens);
    if (!colors) {
        colors = new Map();
        parsedColors.set(tokens, colors);
    }
    let color = colors.get(seriesId);
    if (color === undefined) {
        // the canvas' own context normalizes any CSS colour it accepts, a system colour by the
        // element's scheme and the page's forced colours (`#rrggbb` or `rgba(...)`); one it keeps
        // in another space (oklch) is read back from a pixel, off the page; one it refuses is the
        // element's own colour, as `paintMark` draws it
        context.fillStyle = INHERITED_COLOR;
        context.fillStyle = tokens.series[seriesId]?.color ?? INHERITED_COLOR;
        const normalized = context.fillStyle;
        color =
            parseCanvasColor(normalized) ??
            (typeof normalized === "string"
                ? host?.parseColor?.(normalized)
                : undefined) ??
            null;
        colors.set(seriesId, color);
    }
    return color ?? undefined;
}

/** What `rasterScatter` drew. */
interface Rastered {
    readonly series: ReadonlySet<string>;
    readonly points: number;
    readonly densityCells: number;
}

const NOTHING: Rastered = {
    series: NOTHING_RASTERED,
    points: 0,
    densityCells: 0,
};

/** The buffers rasterScatter keeps between paints of one size. */
interface RasterBuffers {
    image: (width: number, height: number) => ImageData | undefined;
    grid?: DensityGrid;
}

/**
 * Writes the scatter points of every visible series into one pixel buffer of the plot and puts it
 * on the canvas; returns what it drew. Square points are written as pixels, round ones stamped
 * from a coverage mask; when every series is opaque squares of one size and the points outnumber
 * the plot's device pixels, they are aggregated per pixel first (level of detail). A series whose
 * colour the context does not normalize to RGB, and a sized one (bubbles), is left to the paths.
 */
function rasterScatter(
    context: CanvasRenderingContext2D,
    view: ChartView,
    tokens: ChartTokens,
    scaleX: number,
    scaleY: number,
    opacityOf: (seriesId: string) => number,
    buffers: RasterBuffers,
    levelOfDetail: boolean,
    host: CanvasHost,
): Rastered {
    const candidates = view.series.filter(
        (series) =>
            series.kind === "scatter" &&
            // a bubble's radius is its own: drawn by the paths (Issue #59)
            !series.sizeRange &&
            tokens.series[series.seriesId] !== undefined &&
            colorOf(context, tokens, series.seriesId, host) !== undefined,
    );
    if (candidates.length === 0) return NOTHING;
    const { plot } = view;
    const x = Math.round(plot.x * scaleX);
    const y = Math.round(plot.y * scaleY);
    const width = Math.round((plot.x + plot.width) * scaleX) - x;
    const height = Math.round((plot.y + plot.height) * scaleY) - y;
    if (width <= 0 || height <= 0) return NOTHING;
    const image = buffers.image(width, height);
    if (!image?.data) return NOTHING;
    const region: RasterRegion = { x, y, width, height, pixels: image.data };
    const own = (series: SeriesView) =>
        tokens.series[series.seriesId] as SeriesTokens;
    let points = 0;
    for (const series of candidates) points += series.length;
    const { grid, densityCells } = rasterScatterLayers(
        region,
        candidates.map((series) => ({
            points: series.points,
            length: series.length,
            color: colorOf(context, tokens, series.seriesId) as Rgba,
            opacity: opacityOf(series.seriesId),
            size: own(series).pointSize,
            shape: own(series).pointShape,
        })),
        scaleX,
        scaleY,
        levelOfDetail,
        buffers.grid,
    );
    buffers.grid = grid;
    context.putImageData(image, x, y);
    return {
        series: new Set(candidates.map((series) => series.seriesId)),
        points,
        densityCells,
    };
}

const sameKey = (a: readonly unknown[], b: readonly unknown[]) =>
    a.length === b.length &&
    a.every((value, index) => Object.is(value, b[index]));

/** A preview's transform, CSS pixels: new = s × old + t on each axis. */
interface PreviewTransform {
    readonly sx: number;
    readonly tx: number;
    readonly sy: number;
    readonly ty: number;
}

/** How far a preview may drift from its exact frame before the painter paints exactly again. */
const PREVIEW_SCALE = 1.25;
/** The least share of the plot the transformed exact frame must still cover. */
const PREVIEW_COVERAGE = 0.85;

/** The same transform on every axis of one dimension, or undefined. */
function dimensionTransform(
    view: ChartView,
    axisIds: readonly string[],
    exact: ReadonlyMap<string, AxisLine>,
): { s: number; t: number } | undefined {
    let result: { s: number; t: number } | undefined;
    for (const axisId of axisIds) {
        const axis = view.axisBy[axisId];
        const now = axis && axisLine(axis);
        const then = exact.get(axisId);
        if (!now || !then) return undefined;
        const s = now.a / then.a;
        const t = now.p0 + now.a * (then.d0 - now.d0) - s * then.p0;
        if (!Number.isFinite(s) || !Number.isFinite(t)) return undefined;
        if (
            result &&
            (Math.abs(result.s - s) > 1e-9 * Math.abs(s) ||
                Math.abs(result.t - t) > 1e-6)
        ) {
            return undefined;
        }
        result = { s, t };
    }
    return result;
}

/** The share of [start, start + length] the transformed span still covers. */
function covered(start: number, length: number, s: number, t: number) {
    const a = s * start + t;
    const b = s * (start + length) + t;
    const from = Math.max(start, Math.min(a, b));
    const to = Math.min(start + length, Math.max(a, b));
    return length > 0 ? Math.max(0, to - from) / length : 0;
}

/** A preview that scales a scatter view's picture up: its points would grow past their size. */
function enlargesPoints(view: ChartView, transform: PreviewTransform): boolean {
    return (
        (transform.sx > 1 + 1e-9 || transform.sy > 1 + 1e-9) &&
        view.series.some((series) => series.kind === "scatter")
    );
}

/** A first guess of the points a step goes through per ms, until one is measured. */
const FIRST_RATE = 10_000;
/** The least a measure must last to count, ms (shorter ones are the clock's noise). */
const MEASURE_MIN_MS = 1;
/**
 * A step's time for its points, ms: half a chunk's, as the rest of the step (the plot's pixels
 * written and put) costs about as much again.
 */
const STEP_BUDGET_MS = CHUNK_BUDGET_MS / 2;
/** The least a step may draw, whatever the measure. */
const MIN_STEP_POINTS = 5_000;
/** How long the exact frame takes to blend in over a sampled step, ms. */
const BLEND_MS = 150;

/** Creates the painter of one canvas, over a chart's engine. */
export function createCanvasPainter(
    options: CanvasPainterOptions,
): CanvasPainter {
    const { engine, model, canvas } = options;
    const host = options.host ?? canvasHostOf(canvas);
    let paint = options.paint ?? paintMark;
    const levelOfDetail = options.levelOfDetail ?? true;
    const { data } = options;
    const progressiveFrom =
        options.progressive === false
            ? Number.POSITIVE_INFINITY
            : (options.progressive ?? PROGRESSIVE_POINTS);
    const previews =
        (options.preview ?? true) && host.createCanvas !== undefined;
    const kinds =
        options.kind === undefined
            ? undefined
            : typeof options.kind === "string"
              ? [options.kind]
              : options.kind;
    /** the last filtered series list, kept while the view's series are the same */
    let filtered: {
        source: readonly SeriesView[];
        series: readonly SeriesView[];
    } = { source: [], series: [] };
    const ofKinds = (
        view: ChartView,
        only: readonly SeriesKind[],
    ): ChartView => {
        if (filtered.source !== view.series) {
            filtered = {
                source: view.series,
                series: view.series.filter((entry) =>
                    only.includes(entry.kind),
                ),
            };
        }
        return { ...view, series: filtered.series };
    };
    let tokens: ChartTokens | undefined;
    let tokenIds = "";
    // the raster buffer, kept while the plot's size holds: a gesture paints every frame, and a
    // new buffer per frame (a megabyte or more) is garbage the collector pays for mid-gesture
    let image: ImageData | undefined;
    let context2d: CanvasRenderingContext2D | null = null;
    const buffers: RasterBuffers = {
        image: (width, height) => {
            if (image && image.width === width && image.height === height) {
                image.data.fill(0);
                return image;
            }
            image = context2d?.createImageData?.(width, height);
            return image;
        },
    };
    let painted: readonly unknown[] = [];
    let force = 0;
    let stats: PaintStats = {
        paintMs: 0,
        rasterPoints: 0,
        densityCells: 0,
        tokenMs: 0,
        paints: 0,
        previews: 0,
        restamps: 0,
        pyramidFrames: 0,
        exactSteps: 0,
        sampledSteps: 0,
        fallbackSteps: 0,
        stepPoints: 0,
        stepPointsTotal: 0,
        sampleLevel: 0,
        stepBudget: 0,
        stepsReady: false,
        blending: false,
        blends: 0,
        previewing: false,
        pending: false,
        tokenReads: 0,
    };
    /**
     * the last exact frame, copied off the page, and the axes it was drawn with (on the big
     * scatter path, a pyramid frame during a gesture: the picture the next steps transform)
     */
    let exact:
        | {
              surface: OffPageCanvas;
              axes: Map<string, AxisLine>;
              xAxisIds: readonly string[];
              yAxisIds: readonly string[];
              /** the frame's ink, when it is downsampled lines alone: what a zoom step re-stamps */
              ink?: readonly LineInk[];
          }
        | undefined;
    /** the canvas' size in device pixels, as the browser laid it out (where it tells) */
    let device: DeviceSize | undefined;
    const storeOf = (view: ChartView): BackingStore =>
        backingStore(view.width, view.height, host.pixelRatio(), device);
    let previewedSince = false;
    /** when the last frame with a preview ended, and what the last exact frame took */
    let restedAt = 0;
    let exactMs = 0;
    let refineFrame: number | undefined;

    const readTokens = (seriesIds: readonly string[]) => {
        const started = host.now();
        tokens = readChartTokens(
            host.readStyle(canvas),
            seriesIds,
            host.colorScheme?.(canvas),
        );
        tokenIds = seriesIds.join("\u0000");
        stats = {
            ...stats,
            tokenMs: host.now() - started,
            tokenReads: stats.tokenReads + 1,
        };
        return tokens;
    };

    /** Keeps a copy of the frame just painted, for the previews that follow it. */
    const keepExact = (view: ChartView, ink?: readonly LineInk[]) => {
        if (!previews || !host.createCanvas) return;
        const xAxisIds = [
            ...new Set(view.series.map((series) => series.xAxisId)),
        ];
        const yAxisIds = [
            ...new Set(view.series.map((series) => series.yAxisId)),
        ];
        const axes = new Map<string, AxisLine>();
        for (const axisId of [...xAxisIds, ...yAxisIds]) {
            const axis = view.axisBy[axisId];
            const line = axis && axisLine(axis);
            if (!line) {
                exact = undefined;
                return;
            }
            axes.set(axisId, line);
        }
        let surface = exact?.surface;
        if (!surface) {
            surface = host.createCanvas(canvas.width, canvas.height);
        }
        if (surface.width !== canvas.width) surface.width = canvas.width;
        if (surface.height !== canvas.height) surface.height = canvas.height;
        const copy = surface.getContext("2d");
        if (!copy) {
            exact = undefined;
            return;
        }
        copy.setTransform(1, 0, 0, 1, 0, 0);
        copy.clearRect(0, 0, surface.width, surface.height);
        copy.drawImage(canvas as unknown as CanvasImageSource, 0, 0);
        exact = {
            surface,
            axes,
            xAxisIds,
            yAxisIds,
            ...(ink && ink.length > 0 ? { ink } : {}),
        };
    };

    /** The transform from the last exact frame to `view`, while a preview may stand for it. */
    const previewOf = (
        view: ChartView,
        /** any transform at all, however far it drifted (no other picture to show) */
        loose = false,
    ): PreviewTransform | undefined => {
        if (!exact || view.series.length === 0) return undefined;
        if (!(engine.is("zooming") || engine.is("panning"))) return undefined;
        const xAxisIds = [
            ...new Set(view.series.map((series) => series.xAxisId)),
        ];
        const yAxisIds = [
            ...new Set(view.series.map((series) => series.yAxisId)),
        ];
        if (
            !sameKey(xAxisIds, exact.xAxisIds) ||
            !sameKey(yAxisIds, exact.yAxisIds)
        ) {
            return undefined;
        }
        const x = dimensionTransform(view, xAxisIds, exact.axes);
        const y = dimensionTransform(view, yAxisIds, exact.axes);
        if (!x || !y) return undefined;
        const { plot } = view;
        if (loose) return { sx: x.s, tx: x.t, sy: y.s, ty: y.t };
        const drift = (s: number) => s > PREVIEW_SCALE || s < 1 / PREVIEW_SCALE;
        if (drift(x.s) || drift(y.s)) return undefined;
        const coverage =
            covered(plot.x, plot.width, x.s, x.t) *
            covered(plot.y, plot.height, y.s, y.t);
        if (coverage < PREVIEW_COVERAGE) return undefined;
        return { sx: x.s, tx: x.t, sy: y.s, ty: y.t };
    };

    const scheduleRefine = () => {
        refineFrame ??= host.requestFrame(onRefine);
    };
    /**
     * Paints exactly once a whole frame passed with no preview (the gesture rests or ended). While
     * the gesture is still under way, the rest must also have lasted as long as the last exact
     * frame took: on a slow page a step can come a frame late, and an exact frame longer than the
     * rest it answers holds the next steps back, which then look like another rest (a pan of
     * 10 M points at 4× CPU spent four of its five seconds in such repaints).
     */
    const onRefine = () => {
        refineFrame = undefined;
        if (previewedSince) {
            previewedSince = false;
            restedAt = host.now();
            scheduleRefine();
            return;
        }
        if (stats.previewing) {
            if (
                (engine.is("zooming") || engine.is("panning")) &&
                host.now() - restedAt < exactMs
            ) {
                scheduleRefine();
                return;
            }
            force += 1;
            paintIfChanged(true, true);
        }
    };

    // ---- big scatter (Epic E): progressive exact frames, pyramid gesture frames ----
    let job:
        | {
              readonly frame: ProgressiveFrame;
              readonly view: ChartView;
              /** no picture of this view to keep meanwhile: show the points as they come */
              readonly partial: boolean;
              readonly started: number;
          }
        | undefined;
    let jobFrame: number | undefined;
    /** the pyramid frames' own grid (the exact frame's is `buffers.grid`) */
    let pyramidBuffer: DensityGrid | undefined;
    // a gesture under way switches to pyramid frames at its first step after the pyramid is built
    const pyramids = createPyramidCache(host);
    const cancelJob = () => {
        if (jobFrame !== undefined) host.cancelFrame(jobFrame);
        jobFrame = undefined;
        job = undefined;
    };

    // ---- gesture steps from real points (Epic F) ----
    /** the scatter indexes in sample order, prepared in idle time */
    const steps = createStepCache(host, () => {
        stats = { ...stats, stepsReady: true };
    });
    /** the steps' own grid, and a blended plan's pixels */
    let stepBuffer: DensityGrid | undefined;
    let stepPixels: Uint8ClampedArray | undefined;
    /** a blended exact frame's pixels, kept for the next one */
    let framePixels: Uint8ClampedArray | undefined;
    /** the last step's sample level, kept while it still fits (a stable sample) */
    let lastLevel = 0;
    /** the picture on screen is a sampled step */
    let sampledOnScreen = false;
    /** points a step goes through per ms, as measured (a first guess until then) */
    let rate = FIRST_RATE;
    const measured = (points: number, ms: number) => {
        if (ms < MEASURE_MIN_MS || points <= 0) return;
        rate = rate * 0.7 + (points / ms) * 0.3;
    };
    const stepBudget = () =>
        options.stepPoints ??
        Math.max(MIN_STEP_POINTS, Math.round(rate * STEP_BUDGET_MS));

    /**
     * Draws a step of the plan's view from its points, when the indexes are ready: an exact step
     * is the exact frame itself; a sampled one previews until the exact frame. Undefined when not
     * ready (the caller moves the last picture, or draws a pyramid frame).
     */
    const drawStep = (
        view: ChartView,
        plan: ScatterPlan,
        context: CanvasRenderingContext2D,
        scaleX: number,
        scaleY: number,
        started: number,
        /** a gesture's step: the exact frame follows when it rests (otherwise one is under way) */
        gesture: boolean,
    ): ScatterStep | undefined => {
        const indexes = steps.get(plan);
        if (!indexes) return undefined;
        const budget = stepBudget();
        const from = host.now();
        const step = scatterStep(
            view,
            plan,
            indexes,
            scaleX,
            scaleY,
            budget,
            lastLevel,
            stepBuffer,
            stepPixels,
        );
        if (!step) return undefined;
        // only a step its budget held tells the rate (a deep one is mostly fixed costs)
        if (step.points >= budget / 2) measured(step.points, host.now() - from);
        stepBuffer = step.grid;
        stepPixels = step.pixels;
        lastLevel = step.level;
        putDensity(context, plan, step.grid, step.pixels);
        const exactStep = step.kind === "exact";
        sampledOnScreen = !exactStep;
        if (exactStep) {
            // the exact frame's very grid: nothing to refine
            keepExact(view);
        } else if (gesture) {
            previewedSince = true;
            scheduleRefine();
        }
        stats = {
            ...stats,
            paintMs: host.now() - started,
            rasterPoints: exactStep ? step.points : stats.rasterPoints,
            densityCells: exactStep ? step.cells : stats.densityCells,
            paints: stats.paints + 1,
            previews: exactStep ? stats.previews : stats.previews + 1,
            exactSteps: stats.exactSteps + (exactStep ? 1 : 0),
            sampledSteps: stats.sampledSteps + (exactStep ? 0 : 1),
            stepPoints: step.points,
            stepPointsTotal: stats.stepPointsTotal + step.points,
            sampleLevel: step.level,
            stepBudget: budget,
            stepsReady: true,
            previewing: !exactStep,
            pending: false,
        };
        return step;
    };

    // ---- the exact frame blending in over a sampled step (Epic F) ----
    /** the picture on screen when the exact frame came (the blend's start) */
    let blendFrom: OffPageCanvas | undefined;
    let blendFrame: number | undefined;
    const cancelBlend = () => {
        if (blendFrame !== undefined) host.cancelFrame(blendFrame);
        blendFrame = undefined;
        if (stats.blending) stats = { ...stats, blending: false };
    };
    /** Copies the canvas, before the exact frame lands on it; false when it cannot blend. */
    const holdForBlend = (): boolean => {
        if (!previews || !host.createCanvas || host.reducedMotion?.()) {
            return false;
        }
        blendFrom ??= host.createCanvas(canvas.width, canvas.height);
        if (blendFrom.width !== canvas.width) blendFrom.width = canvas.width;
        if (blendFrom.height !== canvas.height)
            blendFrom.height = canvas.height;
        const copy = blendFrom.getContext("2d");
        if (!copy) return false;
        copy.setTransform(1, 0, 0, 1, 0, 0);
        copy.clearRect(0, 0, blendFrom.width, blendFrom.height);
        copy.drawImage(canvas as unknown as CanvasImageSource, 0, 0);
        return true;
    };
    /**
     * The exact frame is on the canvas and kept (`keepExact`): puts the held picture back and
     * fades the exact one in over it, a frame at a time; `final` puts the exact frame itself.
     */
    const startBlend = (
        context: CanvasRenderingContext2D,
        final: () => void,
    ) => {
        const from = blendFrom;
        const to = exact?.surface;
        if (!from || !to) return;
        const draw = (alpha: number) => {
            context.setTransform(1, 0, 0, 1, 0, 0);
            context.clearRect(0, 0, canvas.width, canvas.height);
            context.globalAlpha = 1;
            context.drawImage(from as unknown as CanvasImageSource, 0, 0);
            context.globalAlpha = alpha;
            context.drawImage(to as unknown as CanvasImageSource, 0, 0);
            context.globalAlpha = 1;
        };
        const startedAt = host.now();
        draw(0);
        const next = () => {
            blendFrame = undefined;
            const t = (host.now() - startedAt) / BLEND_MS;
            if (t >= 1) {
                context.setTransform(1, 0, 0, 1, 0, 0);
                context.clearRect(0, 0, canvas.width, canvas.height);
                final();
                stats = { ...stats, blending: false };
                return;
            }
            draw(t);
            blendFrame = host.requestFrame(next);
        };
        stats = { ...stats, blending: true, blends: stats.blends + 1 };
        blendFrame = host.requestFrame(next);
    };

    /**
     * Writes a density grid of the plan's region on the canvas (cleared first); a blended plan's
     * picture is its `pixels`.
     */
    const putDensity = (
        context: CanvasRenderingContext2D,
        plan: ScatterPlan,
        grid: DensityGrid,
        pixels?: Uint8ClampedArray,
    ) => {
        const { region } = plan;
        context2d = context;
        const image = buffers.image(region.width, region.height);
        if (!image?.data) return;
        if (pixels) image.data.set(pixels);
        else
            rasterDensity({ ...region, pixels: image.data }, grid, plan.colors);
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.putImageData(image, region.x, region.y);
    };

    /** Adds a chunk of points to the exact frame; puts it when complete. */
    const runJob = () => {
        jobFrame = undefined;
        const current = job;
        const context = canvas.getContext("2d");
        if (!current || !context) return;
        const started = host.now();
        const done = current.frame.step(
            () => host.now() - started >= CHUNK_BUDGET_MS,
        );
        const grid = current.frame.grid();
        buffers.grid = grid;
        framePixels = current.frame.pixels;
        if (done) {
            job = undefined;
            sampledOnScreen = false;
            // over a step's picture (a sample, a pyramid frame), the exact frame blends in
            const blend =
                stats.previewing && !current.partial && holdForBlend();
            putDensity(context, current.frame.plan, grid, framePixels);
            keepExact(current.view);
            if (blend) {
                const { plan } = current.frame;
                const finished = image;
                startBlend(context, () => {
                    if (finished) {
                        context.putImageData(
                            finished,
                            plan.region.x,
                            plan.region.y,
                        );
                    }
                });
            }
            stats = {
                ...stats,
                paintMs: host.now() - current.started,
                rasterPoints: current.frame.plan.points,
                densityCells: current.frame.cells(),
                paints: stats.paints + 1,
                previewing: false,
                pending: false,
            };
            return;
        }
        if (current.partial) {
            // (a blended plan shows its whole series so far, each over the ones before)
            putDensity(context, current.frame.plan, grid, framePixels);
            let points = 0;
            for (let i = 0; i < grid.count.length; i++)
                points += grid.count[i] as number;
            stats = {
                ...stats,
                rasterPoints: points,
                paints: stats.paints + 1,
            };
        }
        jobFrame = host.requestFrame(runJob);
    };

    /**
     * The big-scatter path of a paint; true when it took the paint. A gesture step is drawn from
     * the points in view (`drawStep`: all of them, or a sample); before the scatter index is ready
     * it is a picture step: the last picture transformed while it is close, else a pyramid frame
     * (kept as the picture to move), else the last picture transformed however far. Anything else
     * starts the exact frame, a chunk at a time.
     */
    const paintBig = (
        view: ChartView,
        current: ChartTokens,
        opacityOf: (seriesId: string) => number,
        gestureStep: boolean,
        /** the exact frame of a view already previewed on screen (the gesture rests) */
        settling: boolean,
    ): boolean => {
        if (!data || paint !== paintMark || !levelOfDetail) {
            cancelJob();
            return false;
        }
        const store = storeOf(view);
        const probe = canvas.getContext("2d");
        if (!probe) {
            cancelJob();
            return false;
        }
        const plan = planScatter(
            view,
            data,
            current,
            (seriesId) => colorOf(probe, current, seriesId, host),
            opacityOf,
            store.scaleX,
            store.scaleY,
            progressiveFrom,
        );
        if (!plan) {
            // no longer big: neither the job nor the pyramid (and the values it holds) stay
            cancelJob();
            pyramids.destroy();
            pyramidBuffer = undefined;
            return false;
        }
        const started = host.now();
        const resized =
            canvas.width !== store.width || canvas.height !== store.height;
        if (gestureStep && !resized) {
            cancelJob();
            if (
                drawStep(
                    view,
                    plan,
                    probe,
                    store.scaleX,
                    store.scaleY,
                    started,
                    true,
                )
            ) {
                return true;
            }
            // not ready yet (Epic E): close to the last picture, that picture scaled and moved
            // (a draw, whatever the volume); past it, a pyramid frame, which then becomes the
            // picture to move
            stats = {
                ...stats,
                fallbackSteps: stats.fallbackSteps + 1,
                stepsReady: false,
            };
            const close = previewOf(view);
            if (close && exact) {
                drawPreview(view, close, started);
                return true;
            }
            const pyramid = pyramids.get(plan);
            const grid =
                pyramid &&
                pyramidFrame(
                    pyramid,
                    view,
                    plan,
                    store.scaleX,
                    store.scaleY,
                    pyramidBuffer,
                );
            if (grid) {
                pyramidBuffer = grid;
                putDensity(probe, plan, grid);
                keepExact(view);
                previewedSince = true;
                scheduleRefine();
                stats = {
                    ...stats,
                    paintMs: host.now() - started,
                    paints: stats.paints + 1,
                    previews: stats.previews + 1,
                    pyramidFrames: stats.pyramidFrames + 1,
                    previewing: true,
                    pending: false,
                };
                return true;
            }
            const transform = previewOf(view, true);
            if (transform && exact) {
                drawPreview(view, transform, started);
                return true;
            }
        }
        // the exact frame, a chunk at a time; the newest view replaces one under way
        cancelJob();
        // a new size: the picture it had, resized, stays up until this one is whole
        const kept = resized && resizeKeeping(store);
        const frame = startProgressiveFrame(
            view,
            plan,
            store.scaleX,
            store.scaleY,
            buffers.grid,
            framePixels,
        );
        if (!frame) return false;
        const pyramid = pyramids.get(plan);
        // the steps' indexes start preparing in idle time too
        steps.get(plan);
        // a new view or look (a reset, a key, a legend toggle, a theme) must not leave the old
        // picture up until the exact frame is complete: a step of it meanwhile (an exact one is
        // the frame itself), else its pyramid frame, or the points as they come
        let partial = resized && !kept;
        if (!partial && !settling) {
            const step = drawStep(
                view,
                plan,
                probe,
                store.scaleX,
                store.scaleY,
                started,
                false,
            );
            if (step?.kind === "exact") return true;
            const grid =
                !step &&
                pyramid &&
                pyramidFrame(
                    pyramid,
                    view,
                    plan,
                    store.scaleX,
                    store.scaleY,
                    pyramidBuffer,
                );
            if (grid) {
                pyramidBuffer = grid;
                putDensity(probe, plan, grid);
                stats = {
                    ...stats,
                    paints: stats.paints + 1,
                    previews: stats.previews + 1,
                    pyramidFrames: stats.pyramidFrames + 1,
                    previewing: true,
                };
            } else if (!step) {
                partial = !kept;
            }
        }
        job = { frame, view, partial, started };
        stats = { ...stats, pending: true };
        runJob();
        return true;
    };

    /**
     * Sizes the canvas (which clears it) and draws the picture it had over the new size, so a
     * resize or a new pixel ratio never shows an empty canvas while a frame is painted across
     * frames; false when there was no picture, or no canvas off the page to hold it.
     */
    const resizeKeeping = (store: BackingStore): boolean => {
        let held: OffPageCanvas | undefined;
        if (
            host.createCanvas &&
            stats.paints > 0 &&
            canvas.width > 0 &&
            canvas.height > 0 &&
            store.width > 0 &&
            store.height > 0
        ) {
            // (no blend is under way here: a new picture stopped it)
            blendFrom ??= host.createCanvas(canvas.width, canvas.height);
            if (blendFrom.width !== canvas.width)
                blendFrom.width = canvas.width;
            if (blendFrom.height !== canvas.height)
                blendFrom.height = canvas.height;
            const copy = blendFrom.getContext("2d");
            if (copy) {
                copy.setTransform(1, 0, 0, 1, 0, 0);
                copy.clearRect(0, 0, blendFrom.width, blendFrom.height);
                copy.drawImage(canvas as unknown as CanvasImageSource, 0, 0);
                held = blendFrom;
            }
        }
        canvas.width = store.width;
        canvas.height = store.height;
        const context = held && canvas.getContext("2d");
        if (!held || !context) return false;
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.drawImage(
            held as unknown as CanvasImageSource,
            0,
            0,
            store.width,
            store.height,
        );
        return true;
    };

    /**
     * Whether a colour hides what is under it, per colour of the last exact frame's ink (a pixel
     * read back at most once a frame): a new frame starts over, so the colours a paint function
     * or the themes went through are not kept.
     */
    let opaqueColors = new Map<string, boolean>();
    let opaqueFrame: readonly LineInk[] | undefined;
    const opaqueInk = (line: LineInk, frame: readonly LineInk[]): boolean => {
        const { color } = line;
        if (line.alpha < 1 || typeof color !== "string") return false;
        if (opaqueFrame !== frame) {
            opaqueFrame = frame;
            opaqueColors = new Map();
        }
        let opaque = opaqueColors.get(color);
        if (opaque === undefined) {
            const parsed = parseCanvasColor(color) ?? host.parseColor?.(color);
            opaque = (parsed?.[3] ?? 0) >= 1;
            opaqueColors.set(color, opaque);
        }
        return opaque;
    };

    /**
     * Draws the last exact frame under a preview's transform, clipped to the plot: its pixels
     * scaled and moved, or, when it is downsampled lines alone and the step changes the scale,
     * its ink columns re-stamped (a stretched picture resamples thin ink: a zoom out drops
     * columns of it, and a scale across the values thickens or thins the stroke).
     */
    const drawPreview = (
        view: ChartView,
        transform: PreviewTransform,
        started: number,
    ) => {
        if (!exact) return;
        const context = canvas.getContext("2d");
        if (!context) return;
        const store = storeOf(view);
        const { plot } = view;
        const ink =
            Math.abs(transform.sx - 1) > 1e-9 ||
            Math.abs(transform.sy - 1) > 1e-9
                ? exact.ink
                : undefined;
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.save();
        context.setTransform(store.scaleX, 0, 0, store.scaleY, 0, 0);
        context.beginPath();
        context.rect(plot.x, plot.y, plot.width, plot.height);
        context.clip();
        if (ink) {
            for (const line of ink) {
                context.fillStyle = line.color;
                context.globalAlpha = line.alpha;
                restampInk(context, line, transform, opaqueInk(line, ink));
            }
        } else {
            context.setTransform(
                transform.sx,
                0,
                0,
                transform.sy,
                transform.tx * store.scaleX,
                transform.ty * store.scaleY,
            );
            // nearest pixels: a smoothed resample blurs thin strokes below the ink they had
            context.imageSmoothingEnabled = false;
            context.drawImage(
                exact.surface as unknown as CanvasImageSource,
                0,
                0,
            );
        }
        context.restore();
        sampledOnScreen = false;
        previewedSince = true;
        scheduleRefine();
        stats = {
            ...stats,
            paintMs: host.now() - started,
            paints: stats.paints + 1,
            previews: stats.previews + 1,
            restamps: stats.restamps + (ink ? 1 : 0),
            previewing: true,
            pending: job !== undefined,
        };
    };

    /**
     * The plan of a dense scatter (opaque squares of one size outnumbering the plot's pixels) in
     * token mode, whatever its volume: its gesture steps can be drawn from its points.
     */
    const denseScatter = (
        view: ChartView,
        current: ChartTokens,
        opacityOf: (seriesId: string) => number,
    ): ScatterPlan | undefined => {
        if (!data || paint !== paintMark || !levelOfDetail || !previews) {
            return undefined;
        }
        const probe = canvas.getContext("2d");
        if (!probe) return undefined;
        const store = storeOf(view);
        return planScatter(
            view,
            data,
            current,
            (seriesId) => colorOf(probe, current, seriesId, host),
            opacityOf,
            store.scaleX,
            store.scaleY,
            0,
        );
    };

    /** Paints when anything drawn changed since the last paint. */
    const paintIfChanged = (
        exactOnly = false,
        /** the refine after a gesture: the view on screen is this one, previewed */
        settling = false,
    ) => {
        const all = engine.get("view");
        const view = kinds ? ofKinds(all, kinds) : all;
        const ids = model.get("chart-state").series.map((entry) => entry.id);
        const current =
            tokens && tokenIds === ids.join("\u0000")
                ? tokens
                : readTokens(ids);
        const selection = model.get("selection");
        const selectedIds = [
            ...new Set(selection.map((point) => point.seriesId)),
        ].join("\u0000");
        const pixelRatio = host.pixelRatio();
        const store = storeOf(view);
        const key = [
            view.series,
            view.plot,
            view.width,
            view.height,
            pixelRatio,
            store.width,
            store.height,
            current,
            selection.length > 0,
            selectedIds,
            paint,
            force,
        ];
        if (sameKey(key, painted)) return;
        // a new picture: a blend under way stops (it never holds input back)
        cancelBlend();
        const onlyGeometry =
            !exactOnly &&
            painted.length > 0 &&
            sameKey(key.slice(1), painted.slice(1));
        painted = key;

        const started = host.now();
        const selecting = selection.length > 0;
        const selected = new Set(selection.map((point) => point.seriesId));
        const opacityOf = (seriesId: string) =>
            selecting && !selected.has(seriesId)
                ? current.unselectedOpacity
                : 1;
        const gestureStep =
            onlyGeometry && (engine.is("zooming") || engine.is("panning"));
        if (paintBig(view, current, opacityOf, gestureStep, settling)) return;
        // a dense scatter below the progressive path (Epic F): its steps from its points too
        const dense = denseScatter(view, current, opacityOf);
        // no scatter to step through any more: its indexes are let go
        if (!dense) steps.destroy();
        if (
            gestureStep &&
            dense &&
            canvas.width === store.width &&
            canvas.height === store.height
        ) {
            const context = canvas.getContext("2d");
            if (
                context &&
                drawStep(
                    view,
                    dense,
                    context,
                    store.scaleX,
                    store.scaleY,
                    started,
                    true,
                )
            ) {
                return;
            }
        }
        const transform = onlyGeometry ? previewOf(view) : undefined;
        if (transform && exact && !enlargesPoints(view, transform)) {
            // the preview: the last exact frame, scaled and moved, clipped to the plot
            drawPreview(view, transform, started);
            return;
        }
        // the gesture rests on a sampled step: the exact frame blends in over it
        const blend =
            settling && sampledOnScreen && stats.previewing && holdForBlend();
        sampledOnScreen = false;

        if (canvas.width !== store.width) canvas.width = store.width;
        if (canvas.height !== store.height) canvas.height = store.height;
        const context = canvas.getContext("2d");
        context2d = context;
        if (!context) return;
        context.setTransform(1, 0, 0, 1, 0, 0);
        context.clearRect(0, 0, store.width, store.height);
        if (view.width <= 0 || view.height <= 0) return;
        context.setTransform(store.scaleX, 0, 0, store.scaleY, 0, 0);
        const { plot } = view;
        context.save();
        context.beginPath();
        context.rect(plot.x, plot.y, plot.width, plot.height);
        context.clip();
        // token mode: scatter points as pixels, under every other mark
        const rastered =
            paint === paintMark
                ? rasterScatter(
                      context,
                      view,
                      current,
                      store.scaleX,
                      store.scaleY,
                      opacityOf,
                      buffers,
                      levelOfDetail,
                      host,
                  )
                : NOTHING;
        // token mode's ink is kept while it is downsampled lines alone (a zoom step re-stamps it)
        const inks: LineInk[] = [];
        recording =
            paint === paintMark && previews && rastered.series.size === 0
                ? inks
                : undefined;
        for (const series of view.series) {
            const seriesTokens = current.series[series.seriesId];
            if (!seriesTokens || rastered.series.has(series.seriesId)) continue;
            context.save();
            const baseline = baselineOf(view, series);
            paint(
                context,
                {
                    seriesId: series.seriesId,
                    kind: series.kind,
                    points: series.points,
                    length: series.length,
                    // made only when a paint function reads them
                    get bars() {
                        return series.bars;
                    },
                    baseline,
                    base:
                        series.baseLength > 0
                            ? { points: series.base, length: series.baseLength }
                            : baseline,
                    series,
                },
                {
                    tokens: seriesTokens,
                    chartTokens: current,
                    selected: selected.has(series.seriesId),
                    selecting,
                    plot,
                    pixelRatio,
                    scaleX: store.scaleX,
                    scaleY: store.scaleY,
                },
            );
            context.restore();
        }
        const ink = recording === inks ? inks : undefined;
        recording = undefined;
        context.restore();
        keepExact(view, ink);
        if (blend && exact) {
            const surface = exact.surface;
            startBlend(context, () => {
                context.drawImage(
                    surface as unknown as CanvasImageSource,
                    0,
                    0,
                );
            });
        }
        // the steps' indexes start preparing in idle time after an exact frame
        if (dense) steps.get(dense);
        exactMs = host.now() - started;
        stats = {
            ...stats,
            paintMs: exactMs,
            rasterPoints: rastered.points,
            densityCells: rastered.densityCells,
            paints: stats.paints + 1,
            previewing: false,
            pending: false,
        };
    };

    // The engine's changes are painted at once, in the listener: a gesture step is committed in
    // the engine's frame, and the SVG overlay commits in the same frame, so the marks and the
    // overlay never stand a frame apart (docs/decisions.md). A change that does not touch the
    // drawing (a hover) is skipped by the key.
    const stopEngine = engine.subscribe((change) => {
        if (change === "view") paintIfChanged();
    });
    let frame: number | undefined;
    const onFrame = () => {
        frame = undefined;
        paintIfChanged(true);
    };
    /** a change from the page (the theme, the pixel ratio): painted on the next frame */
    const schedule = () => {
        frame ??= host.requestFrame(onFrame);
    };
    const stopRatio = host.observePixelRatio(schedule);
    // the canvas' own device size (a fractional ratio): painted in the observer's turn, before
    // the browser draws the frame, when it changes the backing store
    const stopDevice = host.observeDeviceSize?.(canvas, (width, height) => {
        if (device?.width === width && device.height === height) return;
        device = { width, height };
        paintIfChanged(true);
    });
    const stopTheme = host.observeTheme(() => {
        tokens = undefined;
        schedule();
    });
    paintIfChanged(true);

    return {
        get: ((key: keyof PainterGetMap) => {
            switch (key) {
                case "tokens":
                    return (
                        tokens ??
                        readTokens(
                            model
                                .get("chart-state")
                                .series.map((entry) => entry.id),
                        )
                    );
                case "paint-stats":
                    return stats;
                case "unsupported":
                    return NONE_UNSUPPORTED;
                default:
                    return undefined;
            }
        }) as CanvasPainter["get"],
        run: ((action: PainterAction, payload?: unknown) => {
            switch (action) {
                case "set-paint":
                    paint =
                        (payload as PainterActionMap["set-paint"] | undefined)
                            ?.paint ?? paintMark;
                    paintIfChanged(true);
                    return { ok: true, value: null };
                case "refresh-tokens":
                    tokens = undefined;
                    force += 1;
                    paintIfChanged(true);
                    return { ok: true, value: null };
                case "repaint":
                    force += 1;
                    paintIfChanged(true);
                    return { ok: true, value: null };
                default:
                    return {
                        ok: false,
                        error: {
                            code: "unknown_command",
                            message: `No painter action "${action as string}"`,
                        },
                    };
            }
        }) as CanvasPainter["run"],
        snapshot: () => {
            paintIfChanged();
            return snapshotOf(host, canvas);
        },
        destroy: () => {
            stopEngine();
            stopRatio();
            stopDevice?.();
            stopTheme();
            if (frame !== undefined) host.cancelFrame(frame);
            if (refineFrame !== undefined) host.cancelFrame(refineFrame);
            frame = undefined;
            refineFrame = undefined;
            cancelJob();
            cancelBlend();
            pyramids.destroy();
            steps.destroy();
        },
    };
}
