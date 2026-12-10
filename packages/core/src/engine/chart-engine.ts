// The chart engine: one chart on screen. It measures the plot through an injected host, turns
// pointer gestures into commands (batched on the host's frames), and computes the view any
// renderer draws. It holds view state (size, hover, the gesture under way) and changes the model
// only by running commands. Gesture and host injection after Flow's and Calendar's engines
// (fragiola/flow and fragiola/calendar, packages/core/src/engine/), written fresh.

import type { CommandError, CommandResult } from "../commands/command-types.ts";
import { logPanned } from "../commands/viewport.ts";
import type { ChartData, DataChange } from "../data/create-chart-data.ts";
import { dataExtentOf } from "../data/data-extent-of.ts";
import type { Direction } from "../geometry/inline-range.ts";
import {
    type AnnouncedSeriesData,
    announcementOf,
    type ChartAnnouncement,
    DATA_META,
    KEYBOARD_META,
} from "../keyboard/announcement.ts";
import { type ChartSummary, chartSummary } from "../keyboard/chart-summary.ts";
import {
    followedKeymap,
    type KeymapEntry,
    type KeyPress,
    type KeyWalk,
    keyBinding,
    keymapFor,
} from "../keyboard/keymap.ts";
import type {
    ChartLayout,
    LayoutGestureContext,
    LayoutInput,
    LayoutPress,
} from "../marks/chart-layout.ts";
import { isBufferView } from "../marks/create-buffer-view.ts";
import type { Mark } from "../marks/mark.ts";
import { seriesOrientation } from "../model/bar-orientation.ts";
import type { ChartState, ChartTypes, PointRef } from "../model/chart-types.ts";
import type { ChartModel, RunOptions } from "../model/create-chart-model.ts";
import { bandMiddle } from "../scale/band-middle.ts";
import type { Range } from "../scale/range.ts";
import type { JsonSchema } from "../schema/json-schema.ts";
import { validateSchema } from "../schema/validate-schema.ts";
import { axisPixel } from "./axis-pixel.ts";
import { type ChartHost, hostOf, type Size } from "./chart-host.ts";
import type {
    AxisView,
    ChartView,
    EngineChange,
    FocusTarget,
    Hover,
    HoverTarget,
    Insets,
    PlotRect,
    SeriesFocusTarget,
    ViewStats,
} from "./engine-types.ts";
import { hoverAt, pendingIndexes } from "./hover-at.ts";
import { hoverPoints } from "./hover-points.ts";
import { pointPixels } from "./point-pixels.ts";
import { pointShiftsOf } from "./point-shifts.ts";
import { runWhenIdle } from "./run-when-idle.ts";
import {
    clearTouchAction,
    type TouchAction,
    writeTouchAction,
} from "./structural-style.ts";
import { createViewComputer, type ViewLayout } from "./view.ts";

/** A wheel notch of 100 (pixels) zooms by e^(100 × this): about 16 %. */
const WHEEL_SPEED = 0.0015;
/** A wheel gesture ends after this long without a wheel event. */
const WHEEL_IDLE_MS = 150;
/** A press that moves less than this is a click. */
const CLICK_SLOP = 3;
/** `+` zooms in to this share of the span around the focused point; `-` by its inverse. */
const KEY_ZOOM = 0.8;
/** Shift with an arrow pans by this share of the span. */
const KEY_PAN = 0.1;
/** At most one data announcement per this many milliseconds, unless the engine is told otherwise. */
const ANNOUNCE_DATA_MS = 5000;
/** Whether a pixel is inside the plot: never on a plot with no area (it shows nothing). */
const inPlotRect = (plot: PlotRect, x: number, y: number) =>
    plot.width > 0 &&
    plot.height > 0 &&
    x >= plot.x &&
    x <= plot.x + plot.width &&
    y >= plot.y &&
    y <= plot.y + plot.height;

const NO_INSETS: Insets = Object.freeze({
    top: 0,
    bottom: 0,
    start: 0,
    end: 0,
});

/** Every `engine.get` key and its value. */
export interface EngineGetMap<T extends ChartTypes = ChartTypes> {
    view: ChartView<T>;
    hover: Hover<T> | null;
    "plot-rect": PlotRect;
    "view-stats": ViewStats;
    /**
     * the keys the plot answers, for the page's direction (mirrored again when the zoom axis is
     * a reversed x axis) and as the app remapped them: what the app's key help is written from
     */
    keymap: readonly KeymapEntry<T>[];
    /** the point with the keyboard focus, on a visible series, with its pixels */
    "focused-point": FocusTarget<T> | null;
    /** the series with the keyboard focus (the series level), with the box its data takes in the plot */
    "focused-series": SeriesFocusTarget<T> | null;
    /** the last announcement (a record: the app's formatter turns it into text) */
    announcement: ChartAnnouncement<T> | null;
    /**
     * the pointer's value on every axis (a band axis: its band place), or null while nothing is
     * hovered: what another chart takes in `hover-at-value` to show the same place
     */
    "hover-values": HoverValues | null;
    /**
     * every visible series' point at the hover's place on its category or x axis (the hovered
     * point first among its series' order): what a tooltip listing all the series shows. Empty
     * while nothing is hovered; the same array while the hover and the view are the same
     */
    "hover-points": readonly HoverTarget<T>[];
    /**
     * what the chart holds, for the app's own summary (the text its `aria-describedby` points
     * at): the series with their kinds, point counts and extents, and the axes. Data, never a
     * sentence. The same object while the series, the axes and the data are the same; read it
     * again on a `"view"` change
     */
    summary: ChartSummary<T>;
}

/** A value per axis id, in each axis' units. */
export interface HoverValues {
    readonly [axisId: string]: number;
}

/**
 * Every `engine.is` key: `focused` is the plot having the DOM focus, `focus-visible` the same
 * from the keyboard (the browser's `:focus-visible`); `hit-ready` is the hit test able to answer
 * (a big scatter series' index is built after the first frame; until then hover, click and the
 * crosshair have no target, and the engine emits `hover` when it becomes ready). `pressing` is a
 * layout's own drag under way (a map's pan, a globe's turn, a node's drag: `ChartLayout.press`),
 * which the painters step as they step a pan.
 */
export type EngineIsKey =
    | "hovering"
    | "panning"
    | "brushing"
    | "zooming"
    | "pressing"
    | "focused"
    | "focus-visible"
    | "hit-ready";

/** Every `engine.run` action (screen actions: no dot) and its payload. */
export interface EngineActionMap {
    measure: Size;
    "hover-at": { readonly x: number; readonly y: number };
    /**
     * the hover at a place given in values, one per axis id (the first x axis and the first y
     * axis named count): the crosshair of another chart, whatever each chart's size and zoom. A
     * dimension with no value is taken at the plot's middle; a place outside the plot clears
     * the hover
     */
    "hover-at-value": { readonly values: HoverValues };
    "clear-hover": undefined;
    /** a key press on the plot, as the keyboard would send it (`KeyboardEvent.key`) */
    key: KeyPress;
}

/** What only an adapter calls. */
export interface EngineAdapter {
    /** wires the measured element: size observation, gestures, `touch-action`; returns the cleanup */
    attach(element: Element): () => void;
    /**
     * wires a handle of the brush: the element drags (and, focused, moves by the arrow keys,
     * Home and End) one end of the brush's range on an axis, by `brush.set` (transient steps
     * while it drags, then one commit). The end stays inside the axis' whole extent (Home and
     * End are its ends, outside a zoomed view too) and a keyboard step from the other end (on a
     * band axis: a band, and the ends snap to bands' edges). Its presses and keys stay its own:
     * the plot neither pans nor navigates for them. Returns the cleanup
     */
    attachBrushHandle(element: Element, handle: BrushHandle): () => void;
    /**
     * wires the brush's body: the element drags the drawn ranges (the first on each dimension)
     * as they are, and, focused, moves them by the arrow keys, Home and End (a slider over the
     * first range's lower end); by `brush.set`, as a handle does. A range keeps its width and
     * stays inside its axis' whole extent. Its presses and keys stay its own. Returns the cleanup
     */
    attachBrushBody(element: Element): () => void;
    /** the space around the plot and the page's direction */
    setLayout(layout: {
        readonly insets?: Insets;
        readonly direction?: Direction;
    }): void;
    /**
     * stops listening to the model and the data, drops every listener, and detaches the
     * elements still attached (their cleanups then do nothing)
     */
    destroy(): void;
}

/** A handle of the brush: an end of its range on an axis (`start` is the lower value). */
export interface BrushHandle {
    readonly axisId: string;
    readonly edge: "start" | "end";
}

/** An engine verb's arguments: an action and its payload (none for an action that takes none). */
type ActionArgs<A extends keyof EngineActionMap> =
    EngineActionMap[A] extends undefined
        ? [action: A, payload?: undefined]
        : [action: A, payload: EngineActionMap[A]];

/**
 * The chart on screen: the same verbs as the model (`run`, `can`, `check`, `get`, `is`) for what
 * depends on pixels, plus `subscribe`; what only an adapter calls is under `adapter`. `T` types
 * the series and axis ids of what it returns.
 */
export interface ChartEngine<T extends ChartTypes = ChartTypes> {
    /** performs a screen action; it changes the model only by running commands */
    run<A extends keyof EngineActionMap>(
        ...args: ActionArgs<A>
    ): CommandResult<null>;
    /** whether `run` would act */
    can<A extends keyof EngineActionMap>(...args: ActionArgs<A>): boolean;
    /** what `run` would return, with the reason when it would not act; nothing is done */
    check<A extends keyof EngineActionMap>(
        ...args: ActionArgs<A>
    ): CommandResult<null>;
    get<K extends keyof EngineGetMap>(key: K): EngineGetMap<T>[K];
    is(key: EngineIsKey): boolean;
    subscribe(listener: (change: EngineChange) => void): () => void;
    readonly adapter: EngineAdapter;
}

export interface ChartEngineOptions<T extends ChartTypes = ChartTypes> {
    readonly model: ChartModel<T>;
    readonly data: ChartData<T>;
    /** frames, timers, clock and size; default: the attached element's window */
    readonly host?: ChartHost;
    /**
     * the axis wheel, drag and brush act on; default: the first x axis that is not a band, else
     * the first x axis (a band axis zooms and pans over its bands). A y axis follows the
     * pointer's y
     */
    readonly zoomAxisId?: T["axisId"];
    /**
     * the axes a brush drag ranges over: one, or an x axis and a y axis for a rectangle;
     * default: the zoom axis alone. The brush only marks the region: zooming to it
     * (`viewport.fit` with `to: "brush"`) or selecting what it holds (`pointsInBrush`) is the
     * app's choice
     */
    readonly brushAxisIds?: readonly T["axisId"][];
    /**
     * what a plain drag does: `"pan"` (default) or `"brush"`; a drag with Shift held does the
     * other
     */
    readonly dragAction?: "pan" | "brush";
    /**
     * the plot's `touch-action` while attached: `"none"` (default) keeps every touch for the
     * chart; `"pan-y"` (or `"pan-x"`) leaves the page's scroll in that direction to the browser,
     * which then cancels the chart's drag when a touch turns into a scroll
     */
    readonly touchAction?: TouchAction;
    /**
     * The family's layout (polar, hierarchy, ...): it places the marks and answers hover, keys
     * and gestures for them. Without one, the chart is cartesian.
     */
    readonly layout?: ChartLayout;
    /**
     * The plot's keys, remapped: called with the default keymap of the keys' direction (the
     * page's, mirrored again when the zoom axis is a reversed x axis; Down and Up walk the
     * categories when every shown series is a horizontal bar; the family's, with a layout), it
     * returns the keymap the engine follows and `engine.get("keymap")` gives. Drop, replace or
     * add entries; an added one names a command of its own
     * (`{ key: "h", action: "command", command: { command: "series.hide", payload } }`). An entry
     * for Tab, or for Enter, Space or Escape with Shift or Ctrl, is never followed and is left
     * out of the keymap.
     */
    readonly keymap?: (
        defaults: readonly KeymapEntry<T>[],
        direction: Direction,
    ) => readonly KeymapEntry<T>[];
    /**
     * Appended and updated data is announced (a record of kind `"data"`) at most once per this
     * many milliseconds: the first change at once, then the newest state when the interval
     * ends. Default 5000; `false`: never.
     */
    readonly announceData?: number | false;
}

interface Drag {
    readonly pointerId: number;
    readonly mode: "pan" | "brush" | "layout";
    readonly startX: number;
    readonly startY: number;
    readonly additive: boolean;
    /**
     * the end of the zoom axis' domain when the drag began on an axis that follows its data's
     * end: a pan that never takes it back keeps it following
     */
    readonly followEnd?: number;
    /** a press the layout took */
    readonly press?: LayoutPress;
    y: number;
    /** the pointer the last pan step was computed from */
    lastX: number;
    lastY: number;
    x: number;
    /** a move along y makes the press a drag, as one along x does (a y zoom axis, a brush on y) */
    readonly vertical: boolean;
    moved: boolean;
}

/** Creates the engine of one chart. */
/** The payload of each engine action, as a schema: bad input is answered, never thrown. */
const ACTION_SCHEMAS: { readonly [action: string]: JsonSchema | null } = {
    measure: {
        type: "object",
        properties: {
            width: { type: "number", minimum: 0 },
            height: { type: "number", minimum: 0 },
        },
        required: ["width", "height"],
    },
    "hover-at": {
        type: "object",
        properties: { x: { type: "number" }, y: { type: "number" } },
        required: ["x", "y"],
    },
    "hover-at-value": {
        type: "object",
        properties: {
            values: {
                type: "object",
                additionalProperties: { type: "number" },
            },
        },
        required: ["values"],
    },
    "clear-hover": null,
    key: {
        type: "object",
        properties: {
            key: { type: "string", minLength: 1 },
            shift: { type: "boolean" },
            ctrl: { type: "boolean" },
        },
        required: ["key"],
    },
};

export function createChartEngine<T extends ChartTypes = ChartTypes>(
    options: ChartEngineOptions<T>,
): ChartEngine<T> {
    // inside, ids are strings: the registry types only what the app sees
    const { model, data } = options as unknown as ChartEngineOptions;
    const chartLayout = options.layout;
    const dragAction = options.dragAction ?? "pan";
    let host = options.host;
    const listeners = new Set<(change: EngineChange) => void>();
    const extentOf = dataExtentOf(data);
    /** an axis' whole domain: its own extent, else its layout's, else its data's */
    const wholeExtent = (axisId: string, state: ChartState) =>
        state.axes.find((axis) => axis.id === axisId)?.extent ??
        chartLayout?.extent?.(axisId, state, data) ??
        extentOf(axisId, state);
    const viewComputer = createViewComputer(
        model,
        data,
        () => host?.now() ?? 0,
        wholeExtent,
        chartLayout,
    );

    let layout: ViewLayout = {
        width: 0,
        height: 0,
        insets: NO_INSETS,
        direction: "ltr",
    };
    let hover: Hover | null = null;
    /** the pointer over the element, in its pixels (kept to recompute the hover after a change) */
    let pointer: { x: number; y: number } | null = null;
    /**
     * the values `hover-at-value` hovered: the resting pointer's pixel is found from them again
     * after every change of the view (a zoom, a resize, new data)
     */
    let pointerValues: HoverValues | null = null;
    let drag: Drag | null = null;
    const touches = new Map<number, { x: number; y: number }>();
    let pinchDistance = 0;
    let wheelDelta = 0;
    let wheelX = 0;
    let wheelY = 0;
    let zooming = false;
    /** the axis a wheel or pinch zoom found following its data's end, until the gesture ends */
    let wheelFollows: string | undefined;
    let wheelTimer: number | undefined;
    /** the layout took this wheel gesture: its `wheelEnd` commits it, not the cartesian zoom */
    let layoutWheeled = false;
    let frame: number | undefined;
    let focused = false;
    let focusVisible = false;
    let announcement: ChartAnnouncement | null = null;
    let focusCache:
        | {
              point: PointRef | null;
              view: ChartView;
              target: FocusTarget | null;
          }
        | undefined;

    const emit = (change: EngineChange) => {
        for (const listener of [...listeners]) listener(change);
    };

    const view = () => viewComputer.compute(layout);

    // ---- the layout's side: hits, focus and gestures through its marks ----
    const layoutInput = (current: ChartView): LayoutInput => ({
        state: model.get("chart-state"),
        data,
        plot: current.plot,
        direction: layout.direction,
        axisBy: current.axisBy,
    });
    const gestureContext = (): LayoutGestureContext | undefined => {
        const current = view();
        if (!current.layout) return undefined;
        return {
            view: current.layout,
            input: layoutInput(current),
            run: (command, payload, runOptions) =>
                model.run(command as never, payload as never, runOptions),
        };
    };
    const targetOf = (mark: Mark): HoverTarget => ({
        seriesId: mark.seriesId,
        index: mark.index,
        x: data.get(mark.seriesId)?.x[mark.index] ?? mark.index,
        y: mark.value,
        px: mark.x,
        py: mark.y,
    });
    // ---- the hit test's deferred indexes (Epic E): built in idle time after the first frame ----
    let stopWarming: (() => void) | undefined;
    /** a layout on the render pipeline: its one index over the buffers */
    const bufferIndexOf = () => {
        const layout = view().layout;
        return layout && isBufferView(layout) ? layout.index : undefined;
    };
    const hitReady = (): boolean =>
        chartLayout !== undefined
            ? (bufferIndexOf()?.built ?? true)
            : pendingIndexes(view(), data).length === 0;
    /** Builds the visible series' deferred indexes in the page's idle time, then says so. */
    const warmIndexes = () => {
        if (stopWarming || !host || users === 0 || hitReady()) return;
        stopWarming = runWhenIdle(host, (stop) => {
            // not during a gesture: a buffer layout's steps may make new buffers (a 3D camera's),
            // and their index is wanted at rest (Epic H)
            if (chartLayout && (drag || zooming)) return false;
            // a buffer layout's index is built in one go (a query builds it too, when asked first)
            bufferIndexOf()?.build();
            for (const index of chartLayout
                ? []
                : pendingIndexes(view(), data)) {
                if (!index.prepare(stop)) return false;
            }
            stopWarming = undefined;
            // the pointer may be resting on the plot: it gets its target now
            const at = resting();
            if (at && !drag && !zooming) {
                hover = hoverOf(at.x, at.y);
            }
            emit("hover");
            return true;
        });
    };

    /** The hover at a pixel: the layout's mark under it, or the cartesian series' point. */
    const hoverOf = (x: number, y: number): Hover | null => {
        const current = view();
        // a plot with no area (a hidden or collapsed container) has nothing under any pixel
        if (current.plot.width <= 0 || current.plot.height <= 0) return null;
        if (!current.layout) {
            const ready = hitReady();
            if (!ready) warmIndexes();
            return hoverAt(current, data, x, y, ready);
        }
        const { plot } = current;
        if (
            x < plot.x ||
            x > plot.x + plot.width ||
            y < plot.y ||
            y > plot.y + plot.height
        ) {
            return null;
        }
        const mark = current.layout.hit(x, y);
        return { x, y, target: mark ? targetOf(mark) : null };
    };

    const zoomAxis = (): AxisView | undefined => {
        const current = view();
        if (options.zoomAxisId) return current.axisBy[options.zoomAxisId];
        return (
            current.axes.find(
                (axis) => axis.dimension === "x" && axis.scale.kind !== "band",
            ) ?? current.axes.find((axis) => axis.dimension === "x")
        );
    };

    const setHover = (next: Hover | null) => {
        const same =
            next === hover ||
            (next !== null &&
                hover !== null &&
                next.x === hover.x &&
                next.y === hover.y &&
                next.target?.seriesId === hover.target?.seriesId &&
                next.target?.index === hover.target?.index &&
                next.target?.px === hover.target?.px &&
                next.target?.py === hover.target?.py);
        if (same) return;
        hover = next;
        emit("hover");
    };

    /** an axis' value under the pointer (a band axis: the band place), along its dimension */
    const valueAt = (axis: AxisView, x: number, y: number) =>
        axis.scale.invert(axis.dimension === "y" ? y : x);

    const pixelAt = axisPixel;

    /**
     * How far apart two values of an axis are, as a pan moves it: their difference in its units,
     * on a log axis the log of their ratio (a pan there keeps the axis as far zoomed).
     */
    const panDistance = (axis: AxisView, from: number, to: number) =>
        axis.scale.kind === "log" ? Math.log(to / from) : to - from;

    /**
     * Pans a zoomed axis by a `panDistance`: `viewport.pan` on a straight axis; on a log axis a
     * `viewport.zoom` to the domain moved by that ratio (equal ratios are equal distances there).
     */
    const panAxis = (axis: AxisView, by: number, runOptions?: RunOptions) => {
        if (axis.scale.kind !== "log") {
            model.run("viewport.pan", { axisId: axis.axisId, by }, runOptions);
            return;
        }
        const domain = model.get("viewport")[axis.axisId];
        if (!domain || !(domain[0] > 0) || !Number.isFinite(by)) return;
        const state = model.get("chart-state");
        model.run(
            "viewport.zoom",
            {
                axisId: axis.axisId,
                domain: logPanned(domain, by, wholeExtent(axis.axisId, state)),
            },
            runOptions,
        );
    };

    /** the hover's values, kept while the hover and the view are the same */
    let valuesCache:
        | { hover: Hover; view: ChartView; values: HoverValues }
        | undefined;
    const hoverValues = (): HoverValues | null => {
        if (!hover) return null;
        const current = view();
        if (valuesCache?.hover !== hover || valuesCache.view !== current) {
            const values: { [axisId: string]: number } = {};
            for (const axis of current.axes) {
                values[axis.axisId] = valueAt(axis, hover.x, hover.y);
            }
            valuesCache = {
                hover,
                view: current,
                values: Object.freeze(values),
            };
        }
        return valuesCache.values;
    };

    /** every series' point at the hover, kept while the hover and the view are the same */
    let pointsCache:
        | {
              hover: Hover | null;
              view: ChartView;
              points: readonly HoverTarget[];
          }
        | undefined;
    const NO_POINTS: readonly HoverTarget[] = Object.freeze([]);
    let summarized:
        | {
              series: ChartState["series"];
              axes: ChartState["axes"];
              revision: number;
              summary: ChartSummary;
          }
        | undefined;
    const summary = (): ChartSummary => {
        const state = model.get("chart-state");
        const revision = data.revision();
        if (
            summarized?.series !== state.series ||
            summarized.axes !== state.axes ||
            summarized.revision !== revision
        ) {
            summarized = {
                series: state.series,
                axes: state.axes,
                revision,
                summary: chartSummary(state, data),
            };
        }
        return summarized.summary;
    };
    const hoverPointsNow = (): readonly HoverTarget[] => {
        if (!hover) return NO_POINTS;
        const current = view();
        if (pointsCache?.hover !== hover || pointsCache.view !== current) {
            const found = current.layout
                ? hover.target
                    ? [hover.target]
                    : []
                : hoverPoints(current, data, hover);
            // a commit that moved no point (a selection, a brush) keeps the same array
            const last = pointsCache?.points;
            const same =
                last !== undefined &&
                last.length === found.length &&
                found.every((point, index) => {
                    const before = last[index];
                    return (
                        before !== undefined &&
                        before.seriesId === point.seriesId &&
                        before.index === point.index &&
                        before.px === point.px &&
                        before.py === point.py
                    );
                });
            pointsCache = {
                hover,
                view: current,
                points: same
                    ? last
                    : found.length > 0
                      ? Object.freeze(found)
                      : NO_POINTS,
            };
        }
        return pointsCache.points;
    };

    /**
     * The pixel of a place given in values: the first x axis and the first y axis named, a
     * dimension with no value at the plot's middle; null when a value has no pixel (a log
     * axis' zero).
     */
    const pixelOf = (values: HoverValues): { x: number; y: number } | null => {
        const { plot, axisBy } = view();
        const at = {
            x: plot.x + plot.width / 2,
            y: plot.y + plot.height / 2,
        };
        const given = { x: false, y: false };
        for (const axisId of Object.keys(values)) {
            const axis = Object.hasOwn(axisBy, axisId)
                ? axisBy[axisId]
                : undefined;
            if (!axis || given[axis.dimension]) continue;
            given[axis.dimension] = true;
            at[axis.dimension] = pixelAt(axis, values[axisId] as number);
        }
        return Number.isFinite(at.x) && Number.isFinite(at.y) ? at : null;
    };

    /** The resting pointer: one placed by values finds its pixel in the view as it is now. */
    const resting = () => {
        if (pointerValues) pointer = pixelOf(pointerValues);
        return pointer;
    };

    /** The axes a brush drag ranges over (`brushAxisIds`, else the zoom axis). */
    const brushAxes = (): AxisView[] => {
        if (!options.brushAxisIds) {
            const axis = zoomAxis();
            return axis ? [axis] : [];
        }
        const { axisBy } = view();
        const axes: AxisView[] = [];
        for (const axisId of options.brushAxisIds) {
            const axis = axisBy[axisId];
            if (axis) axes.push(axis);
        }
        return axes;
    };

    /**
     * The brush a drag has drawn so far: a range per brush axis between the press and the
     * pointer, both kept inside the plot (a captured pointer may be anywhere on the page).
     */
    const brushOf = (from: Drag) => {
        const { plot } = view();
        const inX = (x: number) =>
            Math.min(plot.x + plot.width, Math.max(plot.x, x));
        const inY = (y: number) =>
            Math.min(plot.y + plot.height, Math.max(plot.y, y));
        const ranges = brushAxes().map((axis) => ({
            axisId: axis.axisId,
            range: [
                valueAt(axis, inX(from.startX), inY(from.startY)),
                valueAt(axis, inX(from.x), inY(from.y)),
            ] as const,
        }));
        return ranges.length > 0 ? { ranges } : undefined;
    };

    /** Applies the input gathered since the last frame. */
    const flush = () => {
        frame = undefined;
        if (wheelDelta !== 0 && chartLayout?.wheel) {
            const context = gestureContext();
            if (
                context &&
                chartLayout.wheel(context, wheelX, wheelY, wheelDelta)
            ) {
                wheelDelta = 0;
                layoutWheeled = true;
            }
        }
        if (drag?.press && drag.moved) {
            drag.press.move(drag.x, drag.y);
        }
        const axis = zoomAxis();
        if (axis && wheelDelta !== 0) {
            // an axis that follows its data's end zooms around that end, so a zoom keeps a live
            // chart live (a pan takes it away); else around the value under the pointer
            // (to the gesture's end: data appended under it leaves the domain short of the new
            // end, which the gesture's end moves it to, `endWheel`)
            const shown = model.get("viewport")[axis.axisId];
            if (!shown) wheelFollows = undefined;
            else if (model.get("follow").includes(axis.axisId)) {
                wheelFollows = axis.axisId;
            }
            const end = wheelFollows === axis.axisId ? shown?.[1] : undefined;
            model.run(
                "viewport.zoom",
                {
                    axisId: axis.axisId,
                    factor: Math.exp(wheelDelta * WHEEL_SPEED),
                    around: end ?? valueAt(axis, wheelX, wheelY),
                },
                { transient: true },
            );
            wheelDelta = 0;
        }
        if (drag?.moved && drag.mode === "brush") {
            const brush = brushOf(drag);
            if (brush) model.run("brush.set", brush, { transient: true });
        } else if (
            axis &&
            drag?.moved &&
            drag.mode === "pan" &&
            (drag.x !== drag.lastX || drag.y !== drag.lastY)
        ) {
            const current = zoomAxis() ?? axis;
            panAxis(
                current,
                panDistance(
                    current,
                    valueAt(current, drag.x, drag.y),
                    valueAt(current, drag.lastX, drag.lastY),
                ),
                { transient: true },
            );
            drag.lastX = drag.x;
            drag.lastY = drag.y;
        }
        // no hit test during a zoom: a step would query the points under the pointer for a
        // crosshair nobody reads mid-gesture (at 10 M points, tens of ms a step); it comes back
        // when the gesture ends (Epic E, decision 58)
        const at = resting();
        if (at && !drag && !zooming) {
            setHover(hoverOf(at.x, at.y));
        }
    };

    const schedule = () => {
        if (frame === undefined && host) {
            frame = host.requestFrame(flush);
        }
    };

    /** a brush handle is being dragged */
    let handling = false;
    const setGesture = (update: () => void) => {
        const before = `${drag?.moved ? drag.mode : ""}${zooming}${handling}`;
        update();
        if (`${drag?.moved ? drag.mode : ""}${zooming}${handling}` !== before)
            emit("gesture");
    };

    const endWheel = () => {
        wheelTimer = undefined;
        if (frame !== undefined) {
            host?.cancelFrame(frame);
            flush();
        }
        const context =
            layoutWheeled && chartLayout?.wheelEnd
                ? gestureContext()
                : undefined;
        layoutWheeled = false;
        const axis = context ? undefined : zoomAxis();
        if (context) chartLayout?.wheelEnd?.(context);
        if (axis) {
            // the gesture's one non-transient commit: the domain it ended on
            const domain = model.get("viewport")[axis.axisId];
            if (domain) {
                model.run("viewport.zoom", { axisId: axis.axisId, domain });
            } else {
                model.run("viewport.reset", { axisId: axis.axisId });
            }
        }
        setGesture(() => {
            zooming = false;
        });
        const followed = wheelFollows;
        wheelFollows = undefined;
        if (
            followed !== undefined &&
            model.get("viewport")[followed] &&
            !model.get("follow").includes(followed)
        ) {
            // the data grew under a zoom around its end: the axis follows it again
            model.run(
                "viewport.follow",
                { axisId: followed },
                { meta: DATA_META },
            );
        }
        settleViewport();
        if (pointer) schedule();
    };

    // The model and the data are listened to only while someone listens to the engine or an
    // element is attached: an engine nobody uses holds no subscription (a React root mounted
    // twice by StrictMode, or dropped, leaks nothing).
    let users = 0;
    let stopSources: (() => void) | undefined;
    // an animated layout (a force simulation) steps on the host's frames while it moves, and
    // starts again when the model or the data change (a pin, new nodes)
    let stepFrame: number | undefined;
    const stepLoop = () => {
        stepFrame = undefined;
        if (!chartLayout?.step || !host || users === 0) return;
        const moving = chartLayout.step();
        emit("view");
        if (moving) stepFrame = host.requestFrame(stepLoop);
    };
    const startStepping = () => {
        if (chartLayout?.step && host && users > 0 && stepFrame === undefined) {
            stepFrame = host.requestFrame(stepLoop);
        }
    };
    const stopStepping = () => {
        if (stepFrame !== undefined) host?.cancelFrame(stepFrame);
        stepFrame = undefined;
    };
    const onSourceChange = () => {
        emit("view");
        if (pointer || pointerValues) schedule();
        startStepping();
        warmIndexes();
    };

    // ---- a stream: the viewport, the point references and the announcement follow the data ----
    /** the data changed during a gesture: the viewport waits for its end */
    let unsettled = false;
    /**
     * Applies the viewport policy to the data as it is now. A zoomed axis that follows its
     * extent's end (`ChartState.follow`) is moved to it; one that does not stays where it is,
     * and is only brought back inside the extent when the data under it is gone. Never during a
     * gesture: a drag or a zoom keeps the picture under the pointer, and the policy is applied
     * when it ends.
     */
    const settleViewport = () => {
        if (drag || zooming || touches.size > 1) return;
        if (!unsettled) return;
        unsettled = false;
        const state = model.get("chart-state");
        for (const axisId of Object.keys(state.viewport)) {
            const domain = state.viewport[axisId];
            const extent = wholeExtent(axisId, state);
            if (!domain || !extent) continue;
            if (state.follow?.includes(axisId)) {
                if (domain[1] !== extent[1]) {
                    model.run(
                        "viewport.follow",
                        { axisId },
                        { meta: DATA_META },
                    );
                }
            } else if (domain[0] < extent[0] || domain[1] > extent[1]) {
                model.run(
                    "viewport.pan",
                    { axisId, by: 0 },
                    { meta: DATA_META },
                );
            }
        }
    };
    /**
     * A series lost points at its head, so every index into it moved down: the focused point
     * and the selection are moved with their points, once per model (`points.shift`).
     */
    const shiftPoints = (seriesId: string, dropped: number) => {
        const stored = data.get(seriesId);
        if (!stored) return;
        const known = pointShiftsOf(model);
        const last = known.get(seriesId);
        const sameSeries = last?.lineage === stored.lineage;
        if (sameSeries && last.first >= stored.first) return;
        known.set(seriesId, { lineage: stored.lineage, first: stored.first });
        const by = sameSeries ? last.first - stored.first : -dropped;
        const state = model.get("chart-state");
        if (
            state.focusedPoint?.seriesId === seriesId ||
            state.selection.some((point) => point.seriesId === seriesId)
        ) {
            model.run("points.shift", { seriesId, by }, { meta: DATA_META });
        }
    };
    /** what the stream did to each series since the last data announcement */
    const streamed = new Map<string, { appended: number; dropped: number }>();
    let dataTimer: number | undefined;
    let lastDataAnnouncement = Number.NEGATIVE_INFINITY;
    const announceInterval = options.announceData ?? ANNOUNCE_DATA_MS;
    const announceData = () => {
        if (dataTimer !== undefined) host?.clearTimer(dataTimer);
        dataTimer = undefined;
        if (streamed.size === 0) return;
        const series: AnnouncedSeriesData[] = [];
        for (const [seriesId, change] of streamed) {
            const stored = data.get(seriesId);
            if (!stored) continue;
            const last = stored.length - 1;
            series.push({
                seriesId,
                ...change,
                length: stored.length,
                ...(last >= 0
                    ? {
                          x: stored.x[last] as number,
                          y: stored.y[last] as number,
                      }
                    : {}),
            });
        }
        streamed.clear();
        if (series.length === 0) return;
        lastDataAnnouncement = host?.now() ?? 0;
        announcement = { kind: "data", series, meta: DATA_META };
        emit("announcement");
    };
    const stopAnnouncingData = () => {
        if (dataTimer !== undefined) host?.clearTimer(dataTimer);
        dataTimer = undefined;
        streamed.clear();
    };
    const onDataChange = (seriesId: string, change: DataChange) => {
        if (change.dropped > 0) shiftPoints(seriesId, change.dropped);
        // a deleted series keeps no record of its head (set again, it is a new one)
        if (change.kind === "delete") pointShiftsOf(model).delete(seriesId);
        unsettled = true;
        settleViewport();
        if (
            announceInterval !== false &&
            (change.kind === "append" || change.kind === "update")
        ) {
            const known = streamed.get(seriesId);
            streamed.set(seriesId, {
                appended: (known?.appended ?? 0) + change.appended,
                dropped: (known?.dropped ?? 0) + change.dropped,
            });
            // the first change is said at once, then the newest state when the interval ends
            const wait = host
                ? lastDataAnnouncement + announceInterval - host.now()
                : 0;
            if (wait <= 0) announceData();
            else dataTimer ??= host?.setTimer(announceData, wait);
        }
        // the point under a resting pointer, found again in the data as it is now: the hover
        // never names an index of the data as it was
        const at = hover ? resting() : null;
        if (at && !drag && !zooming) {
            setHover(hoverOf(at.x, at.y));
        }
        onSourceChange();
    };
    /** bumped by `destroy`: releases handed out before it are spent */
    let epoch = 0;
    const retain = () => {
        const at = epoch;
        users += 1;
        if (users === 1) {
            const stopModel = model.subscribe((event) => {
                // the hover never names a series that left the chart or was hidden: the point
                // under the resting pointer is found again among the series as they are now
                const hovered = hover?.target?.seriesId;
                if (
                    hovered !== undefined &&
                    event.before.series !== event.after.series &&
                    !event.after.series.some(
                        (series) => series.id === hovered && !series.hidden,
                    )
                ) {
                    const at = resting();
                    setHover(at ? hoverOf(at.x, at.y) : null);
                }
                onSourceChange();
                const own = chartLayout?.announce?.(event, data);
                const next =
                    own === undefined
                        ? announcementOf(
                              event,
                              data,
                              chartLayout
                                  ? (point) =>
                                        view().layout?.markOf(point)?.fields
                                  : undefined,
                          )
                        : own && { ...own, meta: event.meta };
                if (next) {
                    announcement = next;
                    emit("announcement");
                }
            });
            const stopData = data.subscribe(onDataChange);
            stopSources = () => {
                stopModel();
                stopData();
            };
        }
        let released = false;
        return () => {
            if (released || at !== epoch) return;
            released = true;
            users -= 1;
            if (users === 0) {
                stopSources?.();
                stopSources = undefined;
                // nobody reads the hover any more: no idle work for it
                stopWarming?.();
                stopWarming = undefined;
                stopAnnouncingData();
            }
        };
    };

    /** The focused point, when it is on a visible series and inside its data. */
    const focusedPoint = (): PointRef | null => {
        const point = model.get("focused-point");
        if (!point) return null;
        const series = model.get("series-by", { id: point.seriesId });
        const stored = data.get(point.seriesId);
        if (!series || series.hidden || !stored) return null;
        return point.index < stored.length ? point : null;
    };

    const focusTarget = (): FocusTarget | null => {
        const point = focusedPoint();
        const current = view();
        if (
            focusCache &&
            focusCache.view === current &&
            (focusCache.point === point ||
                (point !== null &&
                    focusCache.point?.seriesId === point.seriesId &&
                    focusCache.point.index === point.index))
        ) {
            return focusCache.target;
        }
        let target: FocusTarget | null = null;
        const mark = point ? current.layout?.markOf(point) : undefined;
        if (point && mark) {
            const { plot } = current;
            target = Object.freeze({
                seriesId: point.seriesId,
                index: point.index,
                x: data.get(point.seriesId)?.x[point.index] ?? point.index,
                y: mark.value,
                px: mark.x,
                py: mark.y,
                inPlot: inPlotRect(plot, mark.x, mark.y),
            });
            focusCache = { point, view: current, target };
            return target;
        }
        // the series' axes from its descriptor: a layout's cartesian series (candles, boxes) has
        // no series view, and its focused point may be inside an aggregated mark
        const series = point
            ? model.get("series-by", { id: point.seriesId })
            : undefined;
        const stored = point ? data.get(point.seriesId) : undefined;
        if (point && series && stored) {
            const pixels = pointPixels(current, series, stored, point.index);
            if (pixels) {
                const { px, py } = pixels;
                // a bubble's radius (Issue #59): what the focus indicator draws around
                const sized = current.series.find(
                    (entry) =>
                        entry.seriesId === point.seriesId && entry.sizeRange,
                );
                target = Object.freeze({
                    seriesId: point.seriesId,
                    index: point.index,
                    x: stored.x[point.index] as number,
                    y: stored.y[point.index] as number,
                    px,
                    py,
                    inPlot: inPlotRect(current.plot, px, py),
                    ...(sized?.radii
                        ? { r: sized.radii[point.index] as number }
                        : {}),
                });
            }
        }
        focusCache = { point, view: current, target };
        return target;
    };

    /** The focused series' box: its data's extents through its axes, inside the plot. */
    let seriesFocusCache:
        | { view: ChartView; seriesId: string; target: SeriesFocusTarget }
        | undefined;
    const seriesFocusTarget = (): SeriesFocusTarget | null => {
        const focus = model.get("focus");
        if (focus.level !== "series") return null;
        const series = model.get("series-by", { id: focus.seriesId });
        const stored = data.get(focus.seriesId);
        if (!series || series.hidden || !stored) return null;
        const current = view();
        if (
            seriesFocusCache?.view === current &&
            seriesFocusCache.seriesId === series.id
        ) {
            return seriesFocusCache.target;
        }
        const { plot } = current;
        /** the pixels of the data's extent along one dimension, kept inside the plot */
        const span = (
            axisId: string,
            extent: Range | undefined,
            from: number,
            size: number,
        ): readonly [number, number] => {
            const axis = current.axisBy[axisId];
            // a band axis, a stack, bars or rules: the values are not where the marks end
            const plain =
                axis !== undefined &&
                axis.scale.kind !== "band" &&
                series.kind !== "bar" &&
                series.kind !== "area" &&
                series.kind !== "rule" &&
                series.stack === undefined;
            if (!axis || !extent || !plain) return [from, from + size];
            const a = axisPixel(axis, extent[0]);
            const b = axisPixel(axis, extent[1]);
            const low = Math.max(from, Math.min(a, b));
            const high = Math.min(from + size, Math.max(a, b));
            return high >= low ? [low, high] : [from, from + size];
        };
        const [x0, x1] = span(
            series.xAxisId,
            stored.extent?.x,
            plot.x,
            plot.width,
        );
        const [y0, y1] = span(
            series.yAxisId,
            stored.extent?.y,
            plot.y,
            plot.height,
        );
        const target: SeriesFocusTarget = Object.freeze({
            seriesId: series.id,
            x: x0,
            y: y0,
            width: x1 - x0,
            height: y1 - y0,
        });
        seriesFocusCache = { view: current, seriesId: series.id, target };
        return target;
    };

    /**
     * The direction the keys follow: the page's, mirrored again when the zoom axis is an x axis
     * that runs reversed (its larger values are towards the reading direction's start), so an
     * arrow moves the way it points on screen.
     */
    const keyDirection = (): Direction => {
        const axis = zoomAxis();
        const reversed =
            axis?.dimension === "x" &&
            model
                .get("chart-state")
                .axes.find((entry) => entry.id === axis.axisId)?.reversed ===
                true;
        if (!reversed) return layout.direction;
        return layout.direction === "rtl" ? "ltr" : "rtl";
    };

    /**
     * How the arrows walk the points: down or up the screen when every shown series is laid
     * along y (a horizontal bar or rule, a horizontal line or area) the way its y axis runs (a
     * band axis' categories top-down, a value axis bottom-up, unless reversed), else inline.
     */
    const keyWalk = (): KeyWalk => {
        const { series, axes } = model.get("chart-state");
        let walk: KeyWalk | undefined;
        for (const entry of series) {
            if (entry.hidden) continue;
            if (seriesOrientation(entry, axes) !== "horizontal") {
                return "inline";
            }
            const axis = axes.find((each) => each.id === entry.yAxisId);
            const down = (axis?.scale === "band") !== (axis?.reversed === true);
            const own: KeyWalk = down ? "down" : "up";
            if (walk !== undefined && walk !== own) return "inline";
            walk = own;
        }
        return walk ?? "inline";
    };

    /** The keymap the engine follows: the keys' direction's, as the app remapped it. */
    let keymapCache:
        | {
              direction: Direction;
              walk: KeyWalk;
              keymap: readonly KeymapEntry[];
          }
        | undefined;
    const keymap = (): readonly KeymapEntry[] => {
        const direction = keyDirection();
        const walk = chartLayout?.keymap ? "inline" : keyWalk();
        if (keymapCache?.direction !== direction || keymapCache.walk !== walk) {
            const defaults =
                chartLayout?.keymap?.(direction) ?? keymapFor(direction, walk);
            const remap = (options as unknown as ChartEngineOptions).keymap;
            keymapCache = {
                direction,
                walk,
                keymap: remap
                    ? followedKeymap(remap(defaults, direction), defaults)
                    : defaults,
            };
        }
        return keymapCache.keymap;
    };

    /** Runs a key's entry through the model (keyboard commands carry `KEYBOARD_META`). */
    const runKey = (entry: KeymapEntry) => {
        const { action } = entry;
        const options = { meta: KEYBOARD_META };
        const point = focusedPoint();
        const current = chartLayout?.key ? view() : undefined;
        if (chartLayout?.key && current?.layout) {
            const target = chartLayout.key({
                action,
                focused: point && current.layout.markOf(point) ? point : null,
                view: current.layout,
                input: layoutInput(current),
                run: (command, payload) =>
                    model.run(command as never, payload as never, options),
            });
            if (target === null) return;
            if (target) {
                model.run("point.focus", target, options);
                return;
            }
        }
        switch (action) {
            case "zoom-in":
            case "zoom-out":
            case "pan-forward":
            case "pan-back": {
                const axis = zoomAxis();
                if (!axis) return;
                const [d0, d1] = axis.domain;
                if (action === "pan-forward" || action === "pan-back") {
                    // a tenth of the view (a log axis: of its ratio)
                    const by = panDistance(axis, d0, d1) * KEY_PAN;
                    panAxis(axis, action === "pan-forward" ? by : -by, options);
                    return;
                }
                const target = point ? focusTarget() : null;
                // an axis that follows its data's end zooms around that end, as the wheel does,
                // so a live chart stays live; else around the focused point when it is in the
                // plot (a band axis: its band's middle), else the middle
                const value = !target
                    ? 0
                    : axis.dimension === "y"
                      ? target.y
                      : target.x;
                // a bar is in the band of its index, any other point in its category's
                const bar =
                    target !== null &&
                    model.get("series-by", { id: target.seriesId })?.kind ===
                        "bar";
                const around = model.get("follow").includes(axis.axisId)
                    ? (model.get("viewport")[axis.axisId]?.[1] ?? d1)
                    : !target?.inPlot
                      ? (d0 + d1) / 2
                      : axis.scale.kind === "band"
                        ? (bar ? target.index : value) +
                          bandMiddle(
                              model
                                  .get("chart-state")
                                  .axes.find(
                                      (entry) => entry.id === axis.axisId,
                                  ),
                          )
                        : value;
                model.run(
                    "viewport.zoom",
                    {
                        axisId: axis.axisId,
                        factor: action === "zoom-in" ? KEY_ZOOM : 1 / KEY_ZOOM,
                        around,
                    },
                    options,
                );
                return;
            }
            case "select":
            case "add-to-selection":
                // above the points the key drills in; on a point it selects it
                if (!point) {
                    model.run("focus.in", {}, options);
                    return;
                }
                model.run(
                    action === "select" ? "selection.set" : "selection.add",
                    { points: [point] },
                    options,
                );
                return;
            case "out":
                if (model.get("brush")) {
                    model.run("brush.clear", {}, options);
                } else {
                    model.run("focus.out", {}, options);
                }
                return;
            case "help":
                announcement = {
                    kind: "keymap",
                    keymap: keymap(),
                    meta: KEYBOARD_META,
                };
                emit("announcement");
                return;
            default:
                if (entry.command) {
                    model.run(
                        entry.command.command as never,
                        (entry.command.payload ?? {}) as never,
                        options,
                    );
                }
        }
    };

    /** The entry of a key press; Command stands for Ctrl, and Alt is never the chart's. */
    const bindingOf = (press: KeyPress) => keyBinding(keymap(), press);

    const local = (
        element: Element,
        event: { clientX: number; clientY: number },
    ) => {
        const rect = element.getBoundingClientRect();
        return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };

    /** the cleanups of the elements attached now: `destroy` runs the ones the adapter has not */
    const attachments = new Set<() => void>();
    /** the element measured last: the pixels of the view are its own */
    let measured: Element | undefined;
    const attach = (element: Element) => {
        measured = element;
        host ??= hostOf(element);
        const activeHost = host;
        const release = retain();
        const stopObserving = activeHost.observeSize(element, (size) => {
            engine.run("measure", size);
        });
        writeTouchAction(element, options.touchAction);
        startStepping();
        warmIndexes();

        const onWheel = (event: WheelEvent) => {
            event.preventDefault();
            const at = local(element, event);
            wheelX = at.x;
            wheelY = at.y;
            wheelDelta +=
                event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
            if (!zooming) {
                setHover(null);
                wheelFollows = undefined;
            }
            setGesture(() => {
                zooming = true;
            });
            if (wheelTimer !== undefined) activeHost.clearTimer(wheelTimer);
            wheelTimer = activeHost.setTimer(endWheel, WHEEL_IDLE_MS);
            schedule();
        };
        // Every pointer the chart follows is captured: its moves and its release come here
        // wherever it goes (a touch is captured by its target already; a mouse is not).
        const capture = (pointerId: number) => {
            try {
                (element as HTMLElement).setPointerCapture?.(pointerId);
            } catch {
                // a pointer that is no longer active cannot be captured: its events still come
            }
        };
        const uncapture = (pointerId: number) => {
            try {
                (element as HTMLElement).releasePointerCapture?.(pointerId);
            } catch {
                // released already
            }
        };
        /** the two touches of a pinch: the first two down, whatever else touches the plot */
        const pinchPair = () => {
            const [a, b] = [...touches.values()];
            return a && b ? ([a, b] as const) : undefined;
        };
        /**
         * Ends the drag under way: its one non-transient commit when it moved, a click at `at`
         * when it did not (none for a press that was cancelled or became a pinch).
         */
        const endDrag = (
            at: { x: number; y: number } | null,
            cancelled: boolean,
        ) => {
            const current = drag;
            if (!current) return;
            if (frame !== undefined) {
                activeHost.cancelFrame(frame);
                frame = undefined;
            }
            const axis = zoomAxis();
            if (current.moved && current.press) {
                if (cancelled && current.press.cancel) current.press.cancel();
                else current.press.end(current.x, current.y);
            } else if (current.moved && current.mode === "brush") {
                const brush = brushOf(current);
                if (brush) model.run("brush.set", brush);
            } else if (current.moved && axis && current.mode === "pan") {
                // the gesture's one non-transient commit. A cancelled drag (the browser took
                // the touch for its scroll) keeps what its steps applied and moves no further:
                // a move no frame drew would be a jump
                panAxis(
                    axis,
                    cancelled
                        ? 0
                        : panDistance(
                              axis,
                              valueAt(axis, current.x, current.y),
                              valueAt(axis, current.lastX, current.lastY),
                          ),
                );
                const domain = model.get("viewport")[axis.axisId];
                if (
                    current.followEnd !== undefined &&
                    domain &&
                    domain[1] >= current.followEnd &&
                    !model.get("follow").includes(axis.axisId)
                ) {
                    // the drag began at the data's end and never went back from it: data that
                    // came in meanwhile left the domain short of the new end, not the hand
                    model.run(
                        "viewport.follow",
                        { axisId: axis.axisId },
                        { meta: DATA_META },
                    );
                }
            } else if (!current.moved && at && !cancelled && hitReady()) {
                // a click before the hit test is ready selects nothing and keeps the selection
                const target = hoverOf(current.x, at.y)?.target ?? null;
                if (target) {
                    const point = {
                        seriesId: target.seriesId,
                        index: target.index,
                    };
                    model.run(
                        current.additive ? "selection.add" : "selection.set",
                        {
                            points: [point],
                        },
                    );
                } else if (model.get("selection").length > 0) {
                    model.run("selection.clear", {});
                }
            }
            setGesture(() => {
                drag = null;
            });
        };
        const onPointerDown = (event: PointerEvent) => {
            const at = local(element, event);
            if (event.pointerType === "touch") {
                touches.set(event.pointerId, at);
                capture(event.pointerId);
                const pair = touches.size === 2 ? pinchPair() : undefined;
                if (pair) {
                    // the second finger: the first one's drag ends where it is (a press that
                    // had not moved is not a tap), and the two zoom
                    endDrag(null, true);
                    pinchDistance = Math.hypot(
                        pair[0].x - pair[1].x,
                        pair[0].y - pair[1].y,
                    );
                    // no hit test while the zoom runs (decision 58), as for the wheel
                    setHover(null);
                    if (!zooming) wheelFollows = undefined;
                    setGesture(() => {
                        zooming = true;
                    });
                }
                // a third finger and more change nothing: the first two pinch
                if (touches.size > 1) return;
            }
            if (event.button !== 0 || drag) return;
            const axis = zoomAxis();
            capture(event.pointerId);
            const context = chartLayout?.press ? gestureContext() : undefined;
            const press = context
                ? (chartLayout?.press?.(
                      context,
                      at.x,
                      at.y,
                      context.view.hit(at.x, at.y),
                  ) ?? undefined)
                : undefined;
            const mode = press
                ? "layout"
                : (dragAction === "brush") !== event.shiftKey
                  ? "brush"
                  : "pan";
            const followEnd =
                mode === "pan" &&
                axis &&
                model.get("follow").includes(axis.axisId)
                    ? model.get("viewport")[axis.axisId]?.[1]
                    : undefined;
            drag = {
                pointerId: event.pointerId,
                mode,
                ...(press ? { press } : {}),
                ...(followEnd !== undefined ? { followEnd } : {}),
                y: at.y,
                startX: at.x,
                startY: at.y,
                // a Shift press that does not move adds, as Ctrl and Cmd do
                additive: event.ctrlKey || event.metaKey || event.shiftKey,
                lastX: at.x,
                lastY: at.y,
                x: at.x,
                vertical:
                    mode === "brush"
                        ? brushAxes().some((entry) => entry.dimension === "y")
                        : axis?.dimension === "y",
                moved: false,
            };
        };
        const onPointerMove = (event: PointerEvent) => {
            const at = local(element, event);
            if (touches.has(event.pointerId)) {
                touches.set(event.pointerId, at);
                const pair = touches.size > 1 ? pinchPair() : undefined;
                if (pair) {
                    const [a, b] = pair;
                    const distance = Math.hypot(a.x - b.x, a.y - b.y);
                    if (pinchDistance > 0 && distance > 0) {
                        // a pinch: spreading the fingers zooms in (a negative wheel delta)
                        wheelDelta +=
                            Math.log(pinchDistance / distance) / WHEEL_SPEED;
                        wheelX = (a.x + b.x) / 2;
                        wheelY = (a.y + b.y) / 2;
                        schedule();
                    }
                    pinchDistance = distance;
                    return;
                }
            }
            pointer = at;
            pointerValues = null;
            if (drag && drag.pointerId === event.pointerId) {
                drag.x = at.x;
                drag.y = at.y;
                if (
                    !drag.moved &&
                    (Math.abs(at.x - drag.startX) > CLICK_SLOP ||
                        ((drag.press || drag.vertical) &&
                            Math.abs(at.y - drag.startY) > CLICK_SLOP))
                ) {
                    setGesture(() => {
                        (drag as Drag).moved = true;
                    });
                    setHover(null);
                }
            }
            schedule();
        };
        const onPointerUp = (event: PointerEvent, cancelled = false) => {
            uncapture(event.pointerId);
            if (touches.delete(event.pointerId)) {
                if (touches.size >= 2) {
                    // one of three fingers left: the pair may have changed, so the next move
                    // measures its distance anew instead of zooming by the difference
                    pinchDistance = 0;
                    return;
                }
                if (touches.size === 1 && zooming) {
                    // the pinch ends with its second-to-last finger; the one left does not
                    // pan: it would start from wherever the pinch left it
                    pinchDistance = 0;
                    endWheel();
                    return;
                }
            }
            if (!drag || drag.pointerId !== event.pointerId) return;
            endDrag(local(element, event), cancelled);
            settleViewport();
            schedule();
        };
        const onPointerLeave = (event: PointerEvent) => {
            // a finger that lifts "leaves" too: what it tapped stays hovered (the crosshair and
            // the tooltip of a tap), until the next touch or the app's `clear-hover`
            if (event.pointerType === "touch") return;
            pointer = null;
            pointerValues = null;
            if (!drag) setHover(null);
        };
        const onDoubleClick = (event: MouseEvent) => {
            const context = chartLayout?.activate
                ? gestureContext()
                : undefined;
            if (context) {
                const at = local(element, event);
                if (
                    chartLayout?.activate?.(
                        context,
                        context.view.hit(at.x, at.y),
                    )
                )
                    return;
            }
            model.run("viewport.reset", {});
        };
        const onKeyDown = (event: KeyboardEvent) => {
            // a key on a control inside the plot (a brush handle, the app's button) is that
            // control's; Alt belongs to the browser and to screen readers; a key that composes
            // text is the input method's
            if (event.target !== element || event.altKey || event.isComposing)
                return;
            const entry = bindingOf({
                key: event.key,
                shift: event.shiftKey,
                ctrl: event.ctrlKey || event.metaKey,
            });
            if (!entry) return;
            event.preventDefault();
            if (focused && !focusVisible) {
                // a key after a click: the focus is the keyboard's now
                focusVisible = true;
                emit("focus");
            }
            runKey(entry);
        };
        const onFocus = () => {
            focused = true;
            focusVisible = element.matches?.(":focus-visible") ?? false;
            emit("focus");
        };
        const onBlur = () => {
            if (!focused) return;
            focused = false;
            focusVisible = false;
            emit("focus");
        };

        element.addEventListener("wheel", onWheel as EventListener, {
            passive: false,
        });
        element.addEventListener("pointerdown", onPointerDown as EventListener);
        element.addEventListener("pointermove", onPointerMove as EventListener);
        element.addEventListener("pointerup", onPointerUp as EventListener);
        const onPointerCancel = (event: PointerEvent) =>
            onPointerUp(event, true);
        element.addEventListener(
            "pointercancel",
            onPointerCancel as EventListener,
        );
        // The capture went away with no release (another element took the pointer): its
        // `pointerup` will not come here, so the gesture ends now, as a cancelled one. After a
        // release the pointer is followed no more and this does nothing. Only the plot's own
        // capture counts: a child's, replaced by the plot's on a touch, bubbles here too.
        const onLostCapture = (event: PointerEvent) => {
            if (event.target === element) onPointerUp(event, true);
        };
        element.addEventListener(
            "lostpointercapture",
            onLostCapture as EventListener,
        );
        element.addEventListener(
            "pointerleave",
            onPointerLeave as EventListener,
        );
        element.addEventListener("dblclick", onDoubleClick as EventListener);
        element.addEventListener("keydown", onKeyDown as EventListener);
        element.addEventListener("focus", onFocus);
        element.addEventListener("blur", onBlur);
        // an element that has the focus already (an engine that replaces another on the same
        // plot) is focused: no focus event comes to say so
        if (!focused && element.ownerDocument?.activeElement === element) {
            onFocus();
        }
        const detach = () => {
            // once: by the adapter, or by `destroy` before it
            if (!attachments.delete(detach)) return;
            element.removeEventListener("keydown", onKeyDown as EventListener);
            element.removeEventListener("focus", onFocus);
            element.removeEventListener("blur", onBlur);
            if (focused) {
                focused = false;
                focusVisible = false;
                emit("focus");
            }
            release();
            if (users === 0) {
                stopStepping();
                stopWarming?.();
                stopWarming = undefined;
            }
            stopObserving();
            clearTouchAction(element);
            element.removeEventListener("wheel", onWheel as EventListener);
            element.removeEventListener(
                "pointerdown",
                onPointerDown as EventListener,
            );
            element.removeEventListener(
                "pointermove",
                onPointerMove as EventListener,
            );
            element.removeEventListener(
                "pointerup",
                onPointerUp as EventListener,
            );
            element.removeEventListener(
                "pointercancel",
                onPointerCancel as EventListener,
            );
            element.removeEventListener(
                "lostpointercapture",
                onLostCapture as EventListener,
            );
            element.removeEventListener(
                "pointerleave",
                onPointerLeave as EventListener,
            );
            touches.clear();
            pinchDistance = 0;
            element.removeEventListener(
                "dblclick",
                onDoubleClick as EventListener,
            );
            if (frame !== undefined) activeHost.cancelFrame(frame);
            if (wheelTimer !== undefined) activeHost.clearTimer(wheelTimer);
            frame = undefined;
            wheelTimer = undefined;
        };
        attachments.add(detach);
        return detach;
    };

    /** An axis' whole extent in its units (a band axis: `[0, categories]`), ascending. */
    const sliderExtent = (axis: AxisView): Range => {
        const extent =
            model.get("axis-extent-by", { axisId: axis.axisId }) ?? axis.domain;
        return extent[0] <= extent[1] ? extent : [extent[1], extent[0]];
    };

    /** The value at a pixel of an axis, along its dimension, unclamped. */
    const valueOfPixel = (axis: AxisView, pixel: number) =>
        axis.scale.invert(pixel) as number;

    /** The plot's span along an axis' dimension: its start pixel and its length. */
    const plotSpan = (axis: AxisView) => {
        const { plot } = view();
        return axis.dimension === "x"
            ? { low: plot.x, length: plot.width }
            : { low: plot.y, length: plot.height };
    };

    /**
     * +1 when an axis' values grow with its pixels, -1 when they shrink (a y axis, a mirrored x
     * axis): which way the slider keys go.
     */
    const risingOf = (axis: AxisView) => {
        const { low, length } = plotSpan(axis);
        return valueOfPixel(axis, low + length) >= valueOfPixel(axis, low)
            ? 1
            : -1;
    };

    /** A keyboard step along an axis, in pixels: a hundredth of the plot, a tenth with Shift. */
    const keyStep = (axis: AxisView, shift: boolean) =>
        Math.max(1, plotSpan(axis).length * (shift ? 0.1 : 0.01));

    /** A keyboard step on a band axis, in bands: one, a tenth of them with Shift. */
    const bandStep = (axis: AxisView, shift: boolean) =>
        shift
            ? Math.max(1, Math.round((sliderExtent(axis)[1] as number) * 0.1))
            : 1;

    /**
     * The brush with one range replaced, committed as a keyboard step, or as a transient step of
     * a drag (the drag's end commits the brush as it is).
     */
    const setRanges = (
        replace: ReadonlyMap<string, Range>,
        how: "drag" | "key",
    ) => {
        const brush = model.get("brush");
        if (!brush) return;
        const ranges = brush.ranges.map((entry) => {
            const range = replace.get(entry.axisId);
            return range ? { axisId: entry.axisId, range } : entry;
        });
        if (how === "drag") {
            setGesture(() => {
                handling = true;
            });
            model.run("brush.set", { ranges }, { transient: true });
        } else {
            model.run("brush.set", { ranges }, { meta: KEYBOARD_META });
        }
    };

    /** Ends a drag of a handle or of the body: one commit of the brush as its last step left it. */
    const endBrushDrag = (moved: boolean) => {
        const brush = moved ? model.get("brush") : null;
        setGesture(() => {
            handling = false;
        });
        if (brush) model.run("brush.set", { ranges: [...brush.ranges] });
    };

    /**
     * Pointer capture for a brush element: what a press on it starts. Its presses are its own
     * (no pan, no brush drawn over this one); a capture that goes elsewhere ends the drag.
     */
    const brushDrag = (
        element: Element,
        drag: {
            start(event: PointerEvent): boolean;
            move(event: PointerEvent): boolean;
        },
    ) => {
        let pointerId: number | undefined;
        let moved = false;
        const onDown = (event: PointerEvent) => {
            event.stopPropagation();
            if (event.button !== 0 || pointerId !== undefined) return;
            if (!drag.start(event)) return;
            pointerId = event.pointerId;
            moved = false;
            try {
                (element as HTMLElement).setPointerCapture?.(event.pointerId);
            } catch {
                // a pointer that is no longer active cannot be captured
            }
        };
        const onMove = (event: PointerEvent) => {
            if (event.pointerId !== pointerId) return;
            event.stopPropagation();
            if (drag.move(event)) moved = true;
        };
        const onUp = (event: PointerEvent) => {
            if (event.pointerId !== pointerId) return;
            event.stopPropagation();
            pointerId = undefined;
            try {
                (element as HTMLElement).releasePointerCapture?.(
                    event.pointerId,
                );
            } catch {
                // released already
            }
            endBrushDrag(moved);
        };
        element.addEventListener("pointerdown", onDown as EventListener);
        element.addEventListener("pointermove", onMove as EventListener);
        element.addEventListener("pointerup", onUp as EventListener);
        element.addEventListener("pointercancel", onUp as EventListener);
        element.addEventListener("lostpointercapture", onUp as EventListener);
        return () => {
            element.removeEventListener("pointerdown", onDown as EventListener);
            element.removeEventListener("pointermove", onMove as EventListener);
            element.removeEventListener("pointerup", onUp as EventListener);
            element.removeEventListener("pointercancel", onUp as EventListener);
            element.removeEventListener(
                "lostpointercapture",
                onUp as EventListener,
            );
            if (pointerId !== undefined) {
                pointerId = undefined;
                setGesture(() => {
                    handling = false;
                });
            }
        };
    };

    /** The pixel of a pointer event along an axis' dimension, in the measured element. */
    const pixelOfEvent = (
        element: Element,
        axis: AxisView,
        event: PointerEvent,
    ) => {
        const at = local(measured ?? element, event);
        return axis.dimension === "y" ? at.y : at.x;
    };

    /**
     * A brush handle: its drag and its keys move one end of the brush's range on its axis. The
     * other ends, and the other axes' ranges, stay. An end stays inside the axis' whole extent
     * (a drag also inside the plot), and never comes closer to the other end than a keyboard
     * step (a band axis: one band, and its ends sit on bands' edges).
     */
    const attachBrushHandle = (element: Element, handle: BrushHandle) => {
        const end = handle.edge === "start" ? 0 : 1;
        /** the brush's range on the handle's axis, and that axis */
        const own = () => {
            const axis = view().axisBy[handle.axisId];
            const range = model
                .get("brush")
                ?.ranges.find((entry) => entry.axisId === handle.axisId)?.range;
            return axis && range ? { axis, range } : undefined;
        };
        /** this handle's end moved to a value, kept in the extent and away from the other end */
        const moved = (axis: AxisView, range: Range, wanted: number): Range => {
            const band = axis.scale.kind === "band";
            const [low, high] = sliderExtent(axis);
            const current = range[end];
            const other = range[1 - end] as number;
            let value = band ? Math.round(wanted) : wanted;
            // inside the extent (an end the app put outside it may stay where it is)
            value = Math.min(
                Math.max(value, Math.min(low, current)),
                Math.max(high, current),
            );
            // a step from the other end: the pixel a keyboard step away, a band away on a band axis
            const rising = risingOf(axis);
            const toward = end === 0 ? -1 : 1;
            const limit = band
                ? other + toward
                : valueOfPixel(
                      axis,
                      pixelAt(axis, other) +
                          toward * rising * keyStep(axis, false),
                  );
            // a range already narrower than that may not narrow further, nor cross
            value =
                end === 0
                    ? Math.min(value, Math.max(Math.min(limit, other), current))
                    : Math.max(
                          value,
                          Math.min(Math.max(limit, other), current),
                      );
            return end === 0 ? [value, other] : [other, value];
        };
        const detachDrag = brushDrag(element, {
            start: () => own() !== undefined,
            move: (event) => {
                const found = own();
                if (!found) return false;
                const { low, length } = plotSpan(found.axis);
                const pixel = Math.min(
                    low + length,
                    Math.max(low, pixelOfEvent(element, found.axis, event)),
                );
                const range = moved(
                    found.axis,
                    found.range,
                    valueOfPixel(found.axis, pixel),
                );
                setRanges(new Map([[handle.axisId, range]]), "drag");
                return true;
            },
        });
        const stop = (event: Event) => event.stopPropagation();
        const onKey = (event: KeyboardEvent) => {
            // the handle's keys are its own: the plot does not navigate its points for them
            event.stopPropagation();
            // a slider has no key with Alt, Ctrl or Command: those are the browser's
            if (event.altKey || event.ctrlKey || event.metaKey) return;
            const found = own();
            if (!found) return;
            const { axis, range } = found;
            const [low, high] = sliderExtent(axis);
            const at = range[end] as number;
            // a slider's keys: along its axis an arrow moves the handle the way it points;
            // across it Up and Right raise the value. Home and End are the lowest and highest
            // values of the axis' whole extent, wherever the axis draws them
            const raise = sliderDirection(axis, event.key);
            let value: number;
            if (event.key === "Home") value = low;
            else if (event.key === "End") value = high;
            else if (raise === 0) return;
            else if (axis.scale.kind === "band") {
                value = at + raise * bandStep(axis, event.shiftKey);
            } else {
                value = valueOfPixel(
                    axis,
                    pixelAt(axis, at) +
                        raise * risingOf(axis) * keyStep(axis, event.shiftKey),
                );
            }
            event.preventDefault();
            setRanges(
                new Map([[handle.axisId, moved(axis, range, value)]]),
                "key",
            );
        };
        element.addEventListener("dblclick", stop);
        element.addEventListener("keydown", onKey as EventListener);
        const detach = () => {
            if (!attachments.delete(detach)) return;
            detachDrag();
            element.removeEventListener("dblclick", stop);
            element.removeEventListener("keydown", onKey as EventListener);
        };
        attachments.add(detach);
        return detach;
    };

    /**
     * Which way a key moves a slider on an axis: +1 raises the value, -1 lowers it, 0 is no
     * arrow. Along the axis an arrow goes the way it points on screen; across it, Up and Right
     * raise the value.
     */
    const sliderDirection = (axis: AxisView, key: string): number => {
        const rising = risingOf(axis);
        const horizontal = axis.dimension === "x";
        switch (key) {
            case "ArrowRight":
                return horizontal ? rising : 1;
            case "ArrowLeft":
                return horizontal ? -rising : -1;
            // a pixel grows downwards: Up is the way of a smaller pixel
            case "ArrowUp":
                return horizontal ? 1 : -rising;
            case "ArrowDown":
                return horizontal ? -1 : rising;
            default:
                return 0;
        }
    };

    /**
     * The brush's body: its drag moves the drawn ranges (the first on each dimension) as they
     * are, and, focused, its keys move the first one (with two, each arrow moves the range of
     * its own dimension the way it points). A range keeps its width and stays inside its axis'
     * whole extent; on a band axis it moves by whole bands.
     */
    const attachBrushBody = (element: Element) => {
        /** the drawn ranges: the first per dimension whose axis is drawn */
        const drawn = () => {
            const brush = model.get("brush");
            const current = view();
            const found: { axis: AxisView; range: Range }[] = [];
            for (const entry of brush?.ranges ?? []) {
                const axis = Object.hasOwn(current.axisBy, entry.axisId)
                    ? current.axisBy[entry.axisId]
                    : undefined;
                if (
                    !axis ||
                    found.some((own) => own.axis.dimension === axis.dimension)
                )
                    continue;
                found.push({ axis, range: entry.range });
            }
            return found;
        };
        /** a range moved by a distance: pixels (bands on a band axis), kept inside the extent */
        const shifted = (axis: AxisView, range: Range, by: number): Range => {
            const [low, high] = sliderExtent(axis);
            const [start, end] = range;
            if (axis.scale.kind === "band") {
                const bands = Math.round(by);
                const move = Math.min(
                    Math.max(bands, Math.min(0, low - start)),
                    Math.max(0, high - end),
                );
                return [start + move, end + move];
            }
            // in pixels, so a log axis moves by ratio; both ends stay inside the extent
            const p0 = pixelAt(axis, start);
            const p1 = pixelAt(axis, end);
            const e0 = pixelAt(axis, low);
            const e1 = pixelAt(axis, high);
            const least = Math.min(e0, e1) - Math.min(p0, p1);
            const most = Math.max(e0, e1) - Math.max(p0, p1);
            const move = Math.min(
                Math.max(by, Math.min(0, least)),
                Math.max(0, most),
            );
            if (move === 0) return range;
            // an end moved onto an edge of the extent is that edge's value, exactly
            const at = (pixel: number) =>
                pixel === e0
                    ? low
                    : pixel === e1
                      ? high
                      : valueOfPixel(axis, pixel);
            return [at(p0 + move), at(p1 + move)];
        };
        let from:
            | {
                  readonly x: number;
                  readonly y: number;
                  readonly ranges: readonly { axis: AxisView; range: Range }[];
              }
            | undefined;
        const detachDrag = brushDrag(element, {
            start: (event) => {
                const ranges = drawn();
                if (ranges.length === 0) return false;
                const at = local(measured ?? element, event);
                from = { x: at.x, y: at.y, ranges };
                return true;
            },
            move: (event) => {
                if (!from) return false;
                const at = local(measured ?? element, event);
                const replace = new Map<string, Range>();
                for (const { axis, range } of from.ranges) {
                    const by =
                        axis.dimension === "x" ? at.x - from.x : at.y - from.y;
                    const distance =
                        axis.scale.kind === "band" && axis.scale.step > 0
                            ? (by / axis.scale.step) *
                              (risingOf(axis) > 0 ? 1 : -1)
                            : by;
                    replace.set(axis.axisId, shifted(axis, range, distance));
                }
                setRanges(replace, "drag");
                return true;
            },
        });
        const onKey = (event: KeyboardEvent) => {
            // the body's keys are its own, as a handle's are
            event.stopPropagation();
            if (event.altKey || event.ctrlKey || event.metaKey) return;
            const ranges = drawn();
            const first = ranges[0];
            if (!first) return;
            const vertical =
                event.key === "ArrowUp" || event.key === "ArrowDown";
            // with a range per dimension, each arrow moves its own dimension's
            const target =
                ranges.length > 1 && (vertical || event.key.startsWith("Arrow"))
                    ? (ranges.find(
                          (own) =>
                              own.axis.dimension === (vertical ? "y" : "x"),
                      ) ?? first)
                    : first;
            const { axis, range } = target;
            const band = axis.scale.kind === "band";
            const [low, high] = sliderExtent(axis);
            let by: number;
            if (event.key === "Home" || event.key === "End") {
                // to the extent's lowest or highest values
                const toLow = event.key === "Home";
                if (band) by = toLow ? low - range[0] : high - range[1];
                else {
                    const edge = pixelAt(axis, toLow ? low : high);
                    const own = pixelAt(axis, toLow ? range[0] : range[1]);
                    by = edge - own;
                }
            } else {
                const raise = sliderDirection(axis, event.key);
                if (raise === 0) return;
                by = band
                    ? raise * bandStep(axis, event.shiftKey)
                    : raise * risingOf(axis) * keyStep(axis, event.shiftKey);
            }
            event.preventDefault();
            setRanges(
                new Map([[axis.axisId, shifted(axis, range, by)]]),
                "key",
            );
        };
        element.addEventListener("keydown", onKey as EventListener);
        const detach = () => {
            if (!attachments.delete(detach)) return;
            detachDrag();
            from = undefined;
            element.removeEventListener("keydown", onKey as EventListener);
        };
        attachments.add(detach);
        return detach;
    };

    /** Why an action would not run: unknown, a payload that is not its shape, or a key not in the keymap. */
    const refusalOf = (
        action: string,
        payload: unknown,
    ): CommandError | null => {
        if (!Object.hasOwn(ACTION_SCHEMAS, action)) {
            return {
                code: "unknown_command",
                message: `No engine action "${action}"`,
            };
        }
        const schema = ACTION_SCHEMAS[action];
        const [issue] = schema ? validateSchema(schema, payload) : [];
        if (issue) {
            return {
                code: "invalid_payload",
                message: `${issue.path} ${issue.message}`,
                ...(issue.path === "/" ? {} : { path: issue.path }),
            };
        }
        if (action === "hover-at-value") {
            const { axisBy } = view();
            for (const axisId of Object.keys(
                (payload as { values: HoverValues }).values,
            )) {
                // own keys only: `constructor` names no axis
                if (!Object.hasOwn(axisBy, axisId)) {
                    return {
                        code: "not_found",
                        message: `No axis "${axisId}"`,
                        path: `/values/${axisId}`,
                    };
                }
            }
        }
        if (action === "key") {
            const press = payload as KeyPress;
            if (!bindingOf(press)) {
                return {
                    code: "not_found",
                    message: `No key "${press.key}" in the keymap`,
                    path: "/key",
                };
            }
        }
        return null;
    };
    const check = (action: string, payload?: unknown): CommandResult<null> => {
        const error = refusalOf(action, payload);
        return error ? { ok: false, error } : { ok: true, value: null };
    };

    const engine: ChartEngine = {
        check: check as ChartEngine["check"],
        can: ((action: string, payload?: unknown) =>
            refusalOf(action, payload) === null) as ChartEngine["can"],
        run: ((action: string, payload?: unknown): CommandResult<null> => {
            const error = refusalOf(action, payload);
            if (error) return { ok: false, error };
            switch (action) {
                case "measure": {
                    const size = payload as Size;
                    if (
                        size.width !== layout.width ||
                        size.height !== layout.height
                    ) {
                        layout = {
                            ...layout,
                            width: size.width,
                            height: size.height,
                        };
                        emit("view");
                        // a hover placed by values finds its pixel at the new size
                        if (pointerValues) schedule();
                        // a layout runs at the first size (none before it): an animated one
                        // starts stepping then
                        startStepping();
                        warmIndexes();
                    }
                    return { ok: true, value: null };
                }
                case "hover-at": {
                    const at = payload as { x: number; y: number };
                    pointer = at;
                    pointerValues = null;
                    setHover(hoverOf(at.x, at.y));
                    return { ok: true, value: null };
                }
                case "hover-at-value": {
                    // kept by copy: the caller's object may change
                    pointerValues = {
                        ...(payload as { values: HoverValues }).values,
                    };
                    const at = pixelOf(pointerValues);
                    pointer = at;
                    setHover(at && hoverOf(at.x, at.y));
                    return { ok: true, value: null };
                }
                case "clear-hover":
                    pointer = null;
                    pointerValues = null;
                    setHover(null);
                    return { ok: true, value: null };
                case "key": {
                    const entry = bindingOf(payload as KeyPress);
                    if (entry) runKey(entry);
                    return { ok: true, value: null };
                }
                default:
                    return { ok: true, value: null };
            }
        }) as ChartEngine["run"],
        get: ((key: keyof EngineGetMap) => {
            switch (key) {
                case "view":
                    return view();
                case "hover":
                    return hover;
                case "plot-rect":
                    return view().plot;
                case "view-stats":
                    return viewComputer.stats();
                case "keymap":
                    return keymap();
                case "focused-point":
                    return focusTarget();
                case "focused-series":
                    return seriesFocusTarget();
                case "announcement":
                    return announcement;
                case "hover-values":
                    return hoverValues();
                case "hover-points":
                    return hoverPointsNow();
                case "summary":
                    return summary();
                default:
                    return undefined;
            }
        }) as ChartEngine["get"],
        is: (key) => {
            switch (key) {
                case "hovering":
                    return hover !== null;
                case "panning":
                    return drag?.moved === true && drag.mode === "pan";
                case "brushing":
                    return (
                        handling ||
                        (drag?.moved === true && drag.mode === "brush")
                    );
                case "zooming":
                    return zooming;
                case "pressing":
                    return drag?.moved === true && drag.mode === "layout";
                case "focused":
                    return focused;
                case "focus-visible":
                    return focusVisible;
                case "hit-ready":
                    return hitReady();
                default:
                    return false;
            }
        },
        subscribe: (listener) => {
            const wrapped = (change: EngineChange) => listener(change);
            listeners.add(wrapped);
            const release = retain();
            return () => {
                listeners.delete(wrapped);
                release();
            };
        },
        adapter: {
            attach,
            attachBrushHandle,
            attachBrushBody,
            setLayout: (next) => {
                const insets = next.insets ?? layout.insets;
                const direction = next.direction ?? layout.direction;
                const sameInsets =
                    insets === layout.insets ||
                    (insets.top === layout.insets.top &&
                        insets.bottom === layout.insets.bottom &&
                        insets.start === layout.insets.start &&
                        insets.end === layout.insets.end);
                if (sameInsets && direction === layout.direction) return;
                layout = {
                    ...layout,
                    insets: sameInsets ? layout.insets : insets,
                    direction,
                };
                emit("view");
            },
            destroy: () => {
                // an element the adapter has not detached yet: its listeners, its observer,
                // the frame and the wheel's end it was waiting for go now, so nothing of a
                // destroyed engine runs later
                for (const detach of [...attachments]) detach();
                stopAnnouncingData();
                stopStepping();
                stopWarming?.();
                stopWarming = undefined;
                stopSources?.();
                stopSources = undefined;
                users = 0;
                epoch += 1;
                listeners.clear();
            },
        },
    };
    return Object.freeze(engine) as unknown as ChartEngine<T>;
}
