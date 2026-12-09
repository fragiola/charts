import {
    type Brush,
    type ChartData,
    type ChartDocument,
    type ChartEngine,
    type ChartHost,
    type ChartLayout,
    type ChartModel,
    type ChartState,
    type ChartTypes,
    type CommandEvent,
    createChartEngine,
    createChartModel,
    type Direction,
    dataExtentOf,
    type Insets,
    type PointRef,
    type Size,
    type TouchAction,
    type Viewport,
} from "@fragiola/charts";
import * as React from "react";
import {
    ChartContext,
    type ChartContextValue,
    useModelValue,
} from "../hooks/internal.ts";
import { useChartGesture } from "../hooks/use-chart-gesture.ts";
import { attachChartRef, type ChartRef } from "../hooks/use-chart-ref.ts";
import {
    dataAttributes,
    type HtmlPartProps,
    useRenderElement,
} from "../utils/use-render.ts";

/** The root's state. */
export interface ChartRootState {
    /** an axis is zoomed or panned away from its full extent */
    readonly zoomed: boolean;
    readonly panning: boolean;
    readonly brushing: boolean;
    readonly zooming: boolean;
}

interface ChartRootOwnProps<T extends ChartTypes = ChartTypes> {
    /**
     * The chart's document (`version: 1`), or pass `model`. It is followed: a document that is
     * another object **and** differs in content is loaded as a new chart (a new model, so the
     * zoom, the selection and the rest are the new document's). The same object, or another
     * one with the same content (an inline literal on a re-render), changes nothing; the
     * content is compared only when the object changes. To change one thing of a chart, run a
     * command (`series.set`, `axis.set`, ...) instead.
     */
    document?: ChartDocument<T>;
    /**
     * a model the app created (to share it, add middleware, or keep it across remounts); it
     * wins over `document`. Another model is followed
     */
    model?: ChartModel<T>;
    /** the series values, keyed by series id. Another store is followed; `data.set` changes one */
    data: ChartData<T>;
    /** frames, timers and size; default: the element's window. Read when the engine is created */
    host?: ChartHost;
    /** the axis wheel, drag and brush act on (followed) */
    zoomAxisId?: T["axisId"];
    /**
     * the axes a brush drag ranges over: one, or an x and a y axis for a rectangle (default:
     * the zoom axis). Zooming to the brush (`viewport.fit` with `to: "brush"`) or selecting what
     * it holds (`pointsInBrush`) is the app's choice. Followed by value
     */
    brushAxisIds?: readonly T["axisId"][];
    /** what a plain drag does: `"pan"` (default) or `"brush"`; Shift does the other (followed) */
    dragAction?: "pan" | "brush";
    /**
     * the plot's `touch-action`: `"none"` (default) keeps every touch for the chart, `"pan-y"`
     * or `"pan-x"` leaves the page's scroll in that direction to the browser (followed)
     */
    touchAction?: TouchAction;
    /**
     * the size the chart is computed for before its element is measured: what a server render
     * (and the first client render, which must match it) draws with. The measured size
     * replaces it. Without it, nothing is drawn until the element is measured
     */
    initialSize?: Size;
    /**
     * a stream's data announcement (a record of kind `"data"`): at most one per this many
     * milliseconds (default 5000), or `false` for none; read when the engine is created
     */
    announceData?: number | false;
    /**
     * The family's layout (`createPolarLayout()`, `createTreemapLayout()`, ...): it places the
     * marks (`Chart.Marks`). One layout per chart: a layout keeps its chart's keyboard and hit
     * state, so two roots never share one. Another layout is followed.
     */
    layout?: ChartLayout;
    /** the space kept around the plot for the axes, in pixels (logical sides) */
    insets?: Partial<Insets>;
    /** the reading direction (default `ltr`): mirrors the x axes */
    dir?: Direction;
    /**
     * the chart, for the components outside this root: the handle of `useChartRef`, or a React
     * ref. It holds the model, the engine and the data while the root is mounted
     */
    chartRef?: ChartRef<T> | React.Ref<ChartContextValue<T>>;
    /** controlled viewport: applied by commands when it differs from the model's */
    viewport?: Viewport;
    /** uncontrolled: the zoom a model the root creates starts with (after the document's) */
    defaultViewport?: Viewport;
    /** every commit's viewport (gesture steps included) */
    onViewportChange?: (viewport: Viewport, event: CommandEvent<T>) => void;
    /** controlled hidden series: shown and hidden by commands when they differ from the model's */
    hiddenSeries?: readonly T["seriesId"][];
    /** uncontrolled: the series hidden when the root creates its model */
    defaultHiddenSeries?: readonly T["seriesId"][];
    /** every commit that shows or hides a series */
    onHiddenSeriesChange?: (
        hiddenSeries: readonly T["seriesId"][],
        event: CommandEvent<T>,
    ) => void;
    /** controlled selection: set by `selection.set` when it differs from the model's */
    selection?: readonly PointRef<T>[];
    /** uncontrolled: the selection a model the root creates starts with */
    defaultSelection?: readonly PointRef<T>[];
    /** every commit's selection */
    onSelectionChange?: (
        selection: readonly PointRef<T>[],
        event: CommandEvent<T>,
    ) => void;
    /** controlled brush: `brush.set`, or `brush.clear` for `null`, when it differs from the model's */
    brush?: Brush<T> | null;
    /** uncontrolled: the brush a model the root creates starts with */
    defaultBrush?: Brush<T>;
    /** every commit's brush (a brush drag's steps included) */
    onBrushChange?: (brush: Brush<T> | null, event: CommandEvent<T>) => void;
    /**
     * controlled keyboard focus: `point.focus`, or `point.blur` for `null`, when it differs
     * from the model's
     */
    focusedPoint?: PointRef<T> | null;
    /** every commit that moves the keyboard's focused point */
    onFocusedPointChange?: (
        point: PointRef<T> | null,
        event: CommandEvent<T>,
    ) => void;
    /** every commit (`CommandEvent`) */
    onCommit?: (event: CommandEvent<T>) => void;
    children?: React.ReactNode;
}

export type ChartRootProps<T extends ChartTypes = ChartTypes> =
    ChartRootOwnProps<T> &
        HtmlPartProps<
            ChartRootState,
            HTMLDivElement,
            keyof ChartRootOwnProps | "dir"
        >;

const DEFAULT_INSETS: Insets = { top: 0, bottom: 0, start: 0, end: 0 };
const EMPTY_DOCUMENT: ChartDocument = { version: 1, axes: [], series: [] };

/** Applies a controlled viewport: zoom each differing axis, reset the ones it leaves out. */
function applyViewport(model: ChartModel, viewport: Viewport) {
    const current = model.get("viewport");
    for (const [axisId, range] of Object.entries(viewport)) {
        const now = current[axisId];
        if (!now || now[0] !== range[0] || now[1] !== range[1]) {
            model.run("viewport.zoom", { axisId, domain: range });
        }
    }
    for (const axisId of Object.keys(current)) {
        if (!(axisId in viewport)) model.run("viewport.reset", { axisId });
    }
}

/** The ids of the hidden series of a state. */
function hiddenOf(state: ChartState): string[] {
    return state.series
        .filter((entry) => entry.hidden)
        .map((entry) => entry.id);
}

/** Applies controlled hidden series: hide the listed ones, show the others. */
function applyHidden(model: ChartModel, hidden: readonly string[]) {
    for (const entry of model.get("chart-state").series) {
        const wanted = hidden.includes(entry.id);
        if (wanted !== entry.hidden) {
            model.run(wanted ? "series.hide" : "series.show", {
                seriesId: entry.id,
            });
        }
    }
}

/** Applies a controlled selection when it differs from the model's. */
function applySelection(model: ChartModel, selection: readonly PointRef[]) {
    const current = model.get("selection");
    const same =
        current.length === selection.length &&
        current.every(
            (point, i) =>
                point.seriesId === selection[i]?.seriesId &&
                point.index === selection[i]?.index,
        );
    if (!same) model.run("selection.set", { points: [...selection] });
}

/** Applies a controlled brush when it differs from the model's. */
function applyBrush(model: ChartModel, brush: Brush | null) {
    const current = model.get("brush");
    if (!brush) {
        if (current) model.run("brush.clear", {});
        return;
    }
    const same =
        current !== null &&
        current.ranges.length === brush.ranges.length &&
        current.ranges.every((entry, i) => {
            const wanted = brush.ranges[i];
            return (
                wanted !== undefined &&
                entry.axisId === wanted.axisId &&
                entry.range[0] === Math.min(...wanted.range) &&
                entry.range[1] === Math.max(...wanted.range)
            );
        });
    if (!same) {
        model.run("brush.set", {
            ranges: brush.ranges.map((entry) => ({
                axisId: entry.axisId,
                range: [entry.range[0], entry.range[1]] as const,
            })),
        });
    }
}

/** Applies a controlled focused point when it differs from the model's. */
function applyFocusedPoint(model: ChartModel, point: PointRef | null) {
    const current = model.get("focused-point");
    if (!point) {
        if (current) model.run("point.blur", {});
        return;
    }
    if (current?.seriesId !== point.seriesId || current.index !== point.index) {
        model.run("point.focus", {
            seriesId: point.seriesId,
            index: point.index,
        });
    }
}

/** What a model is made from, and what an engine is: a change of one makes a new one. */
interface Held {
    readonly context: ChartContextValue;
    readonly modelKey: readonly unknown[];
    readonly engineKey: readonly unknown[];
    /** the last `document` prop compared, and the content of the one the model was made from */
    readonly document: ChartDocument | undefined;
    readonly documentJson: string | undefined;
}

const sameKey = (a: readonly unknown[], b: readonly unknown[]) =>
    a.length === b.length &&
    a.every((value, index) => Object.is(value, b[index]));

/**
 * `Chart.Root`: a chart. Creates the model (from `document`) and the engine, and gives them to
 * every part. A `div`, the positioning context of the plot and the tooltip.
 */
export function ChartRoot<T extends ChartTypes = ChartTypes>(
    props: ChartRootProps<T>,
): React.ReactElement {
    // inside, ids are strings: the registry types only what the app passes and gets back
    const {
        document: input,
        model: givenModel,
        data,
        host,
        zoomAxisId,
        brushAxisIds,
        dragAction,
        touchAction,
        initialSize,
        announceData,
        layout,
        insets,
        dir,
        chartRef,
        viewport,
        defaultViewport,
        onViewportChange,
        hiddenSeries,
        defaultHiddenSeries,
        onHiddenSeriesChange,
        selection,
        defaultSelection,
        onSelectionChange,
        brush,
        defaultBrush,
        onBrushChange,
        focusedPoint,
        onFocusedPointChange,
        onCommit,
        children,
        ...rest
    } = props as unknown as ChartRootProps;

    const top = insets?.top ?? DEFAULT_INSETS.top;
    const bottom = insets?.bottom ?? DEFAULT_INSETS.bottom;
    const start = insets?.start ?? DEFAULT_INSETS.start;
    const end = insets?.end ?? DEFAULT_INSETS.end;
    const direction = dir ?? "ltr";

    // The model and the engine are held across renders and made again only for a change of
    // what they are made from. Making them has no effect outside them (an engine subscribes to
    // nothing until a part reads it), so a render React throws away leaves nothing behind.
    const held = React.useRef<Held | null>(null);
    const previous = held.current;
    // a document is another chart when it is another object with another content: the content
    // is compared once per object, never for a document that is the same object as before
    let documentJson = previous?.documentJson;
    if (!givenModel && (!previous || input !== previous.document)) {
        documentJson = JSON.stringify(input ?? EMPTY_DOCUMENT);
    }
    const modelKey = [
        givenModel,
        givenModel ? undefined : documentJson,
        data,
        layout,
    ];
    const engineKey = [
        zoomAxisId,
        brushAxisIds?.join("\u0000"),
        dragAction,
        touchAction,
    ];
    if (
        !previous ||
        !sameKey(previous.modelKey, modelKey) ||
        !sameKey(previous.engineKey, engineKey)
    ) {
        let model = previous?.context.model;
        if (!previous || !sameKey(previous.modelKey, modelKey)) {
            if (givenModel) {
                model = givenModel;
            } else {
                // an axis' full domain: the layout's when it has one, else the data's
                const ofData = dataExtentOf(data);
                const created = createChartModel(input ?? EMPTY_DOCUMENT, {
                    extentOf: (axisId, state) =>
                        layout?.extent?.(axisId, state, data) ??
                        ofData(axisId, state),
                });
                // the uncontrolled seeds, before anything listens
                if (defaultViewport) applyViewport(created, defaultViewport);
                if (defaultHiddenSeries)
                    applyHidden(created, defaultHiddenSeries);
                if (defaultSelection) applySelection(created, defaultSelection);
                if (defaultBrush) applyBrush(created, defaultBrush);
                model = created;
            }
        }
        const engine: ChartEngine = createChartEngine({
            model: model as ChartModel,
            data,
            host,
            zoomAxisId,
            ...(brushAxisIds ? { brushAxisIds } : {}),
            ...(dragAction ? { dragAction } : {}),
            ...(touchAction ? { touchAction } : {}),
            ...(layout ? { layout } : {}),
            ...(announceData !== undefined ? { announceData } : {}),
        });
        // no effect runs on a server: the first view has its insets, and a size when one is
        // given, from here. An engine that replaces one starts at the size the last one had
        engine.adapter.setLayout({
            insets: { top, bottom, start, end },
            direction,
        });
        const last = previous?.context.engine.get("view");
        if (last && (last.width > 0 || last.height > 0)) {
            engine.run("measure", { width: last.width, height: last.height });
        } else if (initialSize) engine.run("measure", initialSize);
        held.current = {
            context: { model: model as ChartModel, engine, data },
            modelKey,
            engineKey,
            document: input,
            documentJson,
        };
    } else if (previous.document !== input) {
        // the same content in another object: remembered, so it is not compared again
        held.current = { ...previous, document: input };
    }
    const context = (held.current as Held).context;
    const { model, engine } = context;
    // before the first paint, so the first view has its insets
    React.useLayoutEffect(() => {
        engine.adapter.setLayout({
            insets: { top, bottom, start, end },
            direction,
        });
    }, [engine, top, bottom, start, end, direction]);

    // controlled values (semi-controlled: a gesture commits first, the app's next value wins)
    React.useLayoutEffect(() => {
        if (viewport) applyViewport(model, viewport);
    }, [model, viewport]);
    React.useLayoutEffect(() => {
        if (hiddenSeries) applyHidden(model, hiddenSeries);
    }, [model, hiddenSeries]);
    React.useLayoutEffect(() => {
        if (selection) applySelection(model, selection);
    }, [model, selection]);
    React.useLayoutEffect(() => {
        if (brush !== undefined) applyBrush(model, brush);
    }, [model, brush]);
    React.useLayoutEffect(() => {
        if (focusedPoint !== undefined) applyFocusedPoint(model, focusedPoint);
    }, [model, focusedPoint]);

    React.useLayoutEffect(
        () => attachChartRef(chartRef, context),
        [chartRef, context],
    );

    const callbacks = React.useRef({
        onViewportChange,
        onHiddenSeriesChange,
        onSelectionChange,
        onBrushChange,
        onFocusedPointChange,
        onCommit,
    });
    callbacks.current = {
        onViewportChange,
        onHiddenSeriesChange,
        onSelectionChange,
        onBrushChange,
        onFocusedPointChange,
        onCommit,
    };
    React.useEffect(
        () =>
            model.subscribe((event) => {
                const {
                    onViewportChange,
                    onHiddenSeriesChange,
                    onSelectionChange,
                    onBrushChange,
                    onFocusedPointChange,
                    onCommit,
                } = callbacks.current;
                onCommit?.(event);
                if (event.before.viewport !== event.after.viewport) {
                    onViewportChange?.(event.after.viewport, event);
                }
                if (event.before.series !== event.after.series) {
                    const after = hiddenOf(event.after);
                    if (hiddenOf(event.before).join() !== after.join()) {
                        onHiddenSeriesChange?.(after, event);
                    }
                }
                if (event.before.selection !== event.after.selection) {
                    onSelectionChange?.(event.after.selection, event);
                }
                if (event.before.brush !== event.after.brush) {
                    onBrushChange?.(event.after.brush, event);
                }
                if (event.before.focusedPoint !== event.after.focusedPoint) {
                    onFocusedPointChange?.(event.after.focusedPoint, event);
                }
            }),
        [model],
    );

    return (
        <ChartContext.Provider value={context}>
            <RootElement {...rest} dir={dir}>
                {children}
            </RootElement>
        </ChartContext.Provider>
    );
}

/** The root's element, inside the context its state is read from. */
function RootElement(
    props: HtmlPartProps<ChartRootState, HTMLDivElement> & {
        dir: Direction | undefined;
        children?: React.ReactNode;
    },
) {
    const { dir, children, ...rest } = props;
    const zoomed = useModelValue(
        (state) => Object.keys(state.viewport).length > 0,
    );
    const gesture = useChartGesture();
    const state: ChartRootState = { zoomed, ...gesture };
    return useRenderElement("div", rest, {
        state,
        props: {
            ...dataAttributes({
                "charts-part": "root",
                zoomed,
                panning: gesture.panning,
                brushing: gesture.brushing,
                zooming: gesture.zooming,
            }),
            dir,
            children,
        },
        style: { position: "relative" },
    });
}
