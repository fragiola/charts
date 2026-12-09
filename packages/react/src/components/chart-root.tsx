import {
    type AnnounceFormatter,
    type AxisSpec,
    type Brush,
    type Cell,
    type ChartData,
    type ChartDocument,
    type ChartEngine,
    type ChartEngineOptions,
    type ChartFocus,
    type ChartHost,
    type ChartLayout,
    type ChartModel,
    type ChartState,
    type ChartTypes,
    type CommandEvent,
    createChartData,
    createChartEngine,
    createChartModel,
    createDataTable,
    type DataTable,
    type Direction,
    dataExtentOf,
    type Insets,
    type NavigationOptions,
    type PointRef,
    type SeriesSpec,
    type Size,
    type TouchAction,
    type ValidationIssue,
    type Viewport,
} from "@fragiola/charts";
import * as React from "react";
import {
    ChartContext,
    type ChartContextValue,
    type ColumnNames,
    ColumnNamesContext,
    useModelValue,
} from "../hooks/internal.ts";
import { type ChartFormat, FormatContext } from "../hooks/use-chart-format.ts";
import { useChartGesture } from "../hooks/use-chart-gesture.ts";
import { attachChartRef, type ChartRef } from "../hooks/use-chart-ref.ts";
import { type ChartSource, chartSource } from "../utils/chart-source.ts";
import {
    dataAttributes,
    type HtmlPartProps,
    useRenderElement,
} from "../utils/use-render.ts";
import { ChartLiveRegion } from "./chart-live-region.tsx";

/**
 * The root's own live region (`announce`) is in the page for assistive technology only: a
 * one-pixel box that clips its text, with the structural properties every part may write and
 * no other. An app that wants to show the sentences, or to hide them its own way, renders its
 * own `Chart.LiveRegion`.
 */
const HIDDEN_REGION: React.CSSProperties = {
    position: "absolute",
    width: 1,
    height: 1,
    overflow: "hidden",
};

/** The root's state. */
export interface ChartRootState {
    /** an axis is zoomed or panned away from its full extent */
    readonly zoomed: boolean;
    readonly panning: boolean;
    readonly brushing: boolean;
    readonly zooming: boolean;
    /** the `rows`, `columns` or `table` cannot draw the `series` asked for (`onIssues` says why) */
    readonly invalid: boolean;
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
    /**
     * the series values, keyed by series id, of a chart given as a `document` or a `model`.
     * Another store is followed; `data.set` changes one. Not with `rows`, `columns` or `table`:
     * the root then keeps the store itself (`useChart().data`)
     */
    data?: ChartData<T>;
    /**
     * The few-lines path: the app's records, one object per row, drawn by `series`. Each
     * property is a field, typed by its first value: a `Date` is a time, a string a category, a
     * number a number. The root writes the chart's document from them (`inferChart`: scales,
     * axes `"x"` and `"y"`, domains, categories) and keeps the values in its own data store, so
     * every part below is the same as with a `document` and `data`.
     *
     * Rows are followed: other values of the same series update the chart in place (the zoom,
     * the hidden series and the selection stay), other series are a new chart. An array with
     * the same content as the last one changes nothing, but it is read to know: keep large
     * data in state or at module level, not in an inline literal. Not with `document` or
     * `model`, which win.
     */
    rows?: readonly object[];
    /** as `rows`, by field: one array per field (a `Float64Array` is kept without a copy) */
    columns?: { readonly [field: string]: ArrayLike<Cell> };
    /**
     * as `rows`, typed by the app: a table of `createDataTable` (its `types` read ISO dates as
     * times, its `fields` compute a column)
     */
    table?: DataTable;
    /**
     * the series of `rows`, `columns` or `table`: a kind and the two fields each reads
     * (`{ kind: "line", x: "month", y: "revenue" }`), with its `stack`, `curve`, `id` or
     * `yAxisId` (a second value axis) when it has one. Compared by content: an inline array is
     * fine
     */
    series?: readonly SeriesSpec[];
    /**
     * set over what is inferred for an axis, by its id (`{ y: { tickCount: 4 } }`); the
     * inferred ids are `"x"` and `"y"`
     */
    axes?: { readonly [axisId: string]: AxisSpec };
    /**
     * the time zone of a chart inferred from rows (an IANA name or `"UTC"`); default: the
     * host's. A chart rendered on a server gives one (and its `format` a `locale`): the
     * server's zone and locale are not the browser's, so the ticks of a time axis and every
     * written value would differ when the page hydrates
     */
    timeZone?: string;
    /**
     * `"fixed"` (default) writes each value axis' extent from the rows; `"data"` leaves it to
     * the data store, for rows that grow
     */
    extents?: "fixed" | "data";
    /**
     * why the rows cannot draw the series (a field no row has, an unsorted x): the chart is
     * then empty (`data-invalid`), never thrown. Called when the issues change, with an empty
     * list when they are gone
     */
    onIssues?: (issues: readonly ValidationIssue[]) => void;
    /**
     * what the default parts write values with (a `Chart.Axis` and a `Chart.Tooltip` with no
     * children): `chartFormat()` of `@fragiola/charts-react/format`. Without it they render
     * structure and no value
     */
    format?: ChartFormat<T>;
    /**
     * the chart's width over its height (`16 / 9`): the root takes its container's width and
     * this share of it as its height. Without it, and without `height`, the height is the
     * app's CSS
     */
    aspect?: number;
    /** the root's width: pixels, or any CSS length (default: its container's) */
    width?: number | string;
    /** the root's height: pixels, or any CSS length */
    height?: number | string;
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
     * replaces it. Without it, nothing is drawn until the element is measured; a `width` and a
     * `height` in pixels (or a `width` and an `aspect`) are that size when it is not given
     */
    initialSize?: Size;
    /**
     * a stream's data announcement (a record of kind `"data"`): at most one per this many
     * milliseconds (default 5000), or `false` for none; read when the engine is created
     */
    announceData?: number | false;
    /**
     * how the keyboard's focus moves in a model the root creates: `wrap` (a move past an end
     * goes around; default: it stops) and `remember` (drilling in goes back to the series and
     * the point that were left; default: the first ones). Followed by value. A `model` of the
     * app's has its own (`createChartModel({ navigation })`)
     */
    navigation?: NavigationOptions;
    /**
     * the plot's keys, remapped: called with the default keymap of the keys' direction (the
     * reading direction, mirrored again when the zoom axis is a reversed x axis), it returns the
     * keymap the plot follows (`engine.get("keymap")`). Pass a stable function: a new one makes
     * a new engine
     */
    keymap?: ChartEngineOptions<T>["keymap"];
    /**
     * the app's sentence for each announcement record (`ChartAnnouncement`): with it the root
     * renders a `Chart.LiveRegion` of its own, visually hidden, after its children, so a chart
     * that has keys also speaks. Leave it out when the chart has its own `Chart.LiveRegion`
     */
    announce?: AnnounceFormatter<T>;
    /**
     * A layout of the app's or of a family (a `ChartLayout`): it places the marks
     * (`Chart.Marks`). One layout per chart: a layout keeps its chart's keyboard and hit
     * state, so two roots never share one. Another layout is followed.
     */
    layout?: ChartLayout;
    /**
     * the space kept around the plot for the axes, in pixels (logical sides). Default: none for
     * a `document` or a `model`; with `rows`, `columns` or `table`, room for one line of tick
     * labels under the plot and for a value axis' at its start (8, 16, 28 and 48 from the top,
     * clockwise in `ltr`)
     */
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
    /** every commit that moves the keyboard's focus, at any level (chart, series, point) */
    onFocusChange?: (focus: ChartFocus<T>, event: CommandEvent<T>) => void;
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
/** Room for the default axes of a chart made from rows. */
const ROWS_INSETS: Insets = { top: 8, end: 16, bottom: 28, start: 48 };
/** What stands for the document in the model's key while the chart is made from rows. */
const FROM_ROWS = "\u0000rows";
const NO_ISSUES: readonly ValidationIssue[] = Object.freeze([]);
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
 * `Chart.Root`: a chart. Creates the model and the engine and gives them to every part. A `div`,
 * the positioning context of the plot and the tooltip, as wide as its container.
 *
 * The chart is the app's `document` (or `model`) with its `data` store, or, in a few lines, the
 * app's `rows` and the `series` that read them:
 *
 * ```tsx
 * <Chart.Root rows={sales} series={[{ kind: "line", x: "month", y: "revenue" }]} aspect={2}>
 *     <Chart.Plot aria-label="Revenue per month">
 *         <Chart.Series />
 *         <Chart.Axis axisId="x" />
 *         <Chart.Axis axisId="y" />
 *     </Chart.Plot>
 * </Chart.Root>
 * ```
 *
 * Both are the same parts over the same kind of document: the rows only write it
 * (`inferChart`).
 */
export function ChartRoot<T extends ChartTypes = ChartTypes>(
    props: ChartRootProps<T>,
): React.ReactElement {
    // inside, ids are strings: the registry types only what the app passes and gets back
    const {
        document: input,
        model: givenModel,
        data: givenData,
        rows,
        columns,
        table: givenTable,
        series,
        axes,
        timeZone,
        extents,
        onIssues,
        format,
        aspect,
        width,
        height,
        host,
        zoomAxisId,
        brushAxisIds,
        dragAction,
        touchAction,
        initialSize,
        announceData,
        navigation,
        keymap,
        announce,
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
        onFocusChange,
        onCommit,
        children,
        ...rest
    } = props as unknown as ChartRootProps;

    const direction = dir ?? "ltr";

    // The few-lines path: a table of the app's rows, and the document and the store inferred
    // from it. Held across renders, and made again only for another content (`chartSource`).
    const rowsInput = givenTable ?? rows ?? columns;
    const fromRows =
        rowsInput !== undefined && !givenModel && input === undefined;
    const tableOf = React.useRef<{ from: unknown; table: DataTable } | null>(
        null,
    );
    const lastSource = React.useRef<ChartSource | undefined>(undefined);
    let source: ChartSource | undefined;
    if (fromRows) {
        if (tableOf.current?.from !== rowsInput) {
            tableOf.current = {
                from: rowsInput,
                table:
                    givenTable ??
                    createDataTable(rowsInput as readonly object[]),
            };
        }
        source = chartSource.next(
            { table: tableOf.current.table, series, axes, timeZone, extents },
            lastSource.current,
        );
        lastSource.current = source;
    }
    // a chart with no store of the app's has one of its own (empty unless made from rows)
    const ownData = React.useRef<ChartData | null>(null);
    if (!source && !givenData) ownData.current ??= createChartData();
    const data = (source?.data ?? givenData ?? ownData.current) as ChartData;

    const room = fromRows ? ROWS_INSETS : DEFAULT_INSETS;
    const top = insets?.top ?? room.top;
    const bottom = insets?.bottom ?? room.bottom;
    const start = insets?.start ?? room.start;
    const end = insets?.end ?? room.end;
    // a size in pixels is the size a server draws at
    const firstSize =
        initialSize ??
        (typeof width === "number" && typeof height === "number"
            ? { width, height }
            : typeof width === "number" && aspect !== undefined && aspect > 0
              ? { width, height: width / aspect }
              : undefined);

    // The model and the engine are held across renders and made again only for a change of
    // what they are made from. Making them has no effect outside them (an engine subscribes to
    // nothing until a part reads it), so a render React throws away leaves nothing behind.
    const held = React.useRef<Held | null>(null);
    const previous = held.current;
    // a document is another chart when it is another object with another content: the content
    // is compared once per object, never for a document that is the same object as before
    let documentJson = previous?.documentJson;
    if (source) {
        // rows: the model is its store's, and other values are set on it (`chartSource.commit`)
        documentJson = FROM_ROWS;
    } else if (!givenModel && (!previous || input !== previous.document)) {
        documentJson = JSON.stringify(input ?? EMPTY_DOCUMENT);
    }
    const modelKey = [
        givenModel,
        givenModel ? undefined : documentJson,
        data,
        layout,
        givenModel ? undefined : (navigation?.wrap ?? false),
        givenModel ? undefined : (navigation?.remember ?? false),
    ];
    const engineKey = [
        zoomAxisId,
        brushAxisIds?.join("\u0000"),
        dragAction,
        touchAction,
        keymap,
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
                const created = createChartModel(
                    source?.document ?? input ?? EMPTY_DOCUMENT,
                    {
                        data,
                        ...(navigation ? { navigation } : {}),
                        extentOf: (axisId, state) =>
                            layout?.extent?.(axisId, state, data) ??
                            ofData(axisId, state),
                    },
                );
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
            ...(keymap
                ? { keymap: keymap as ChartEngineOptions["keymap"] }
                : {}),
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
        } else if (firstSize) engine.run("measure", firstSize);
        // and, over the same model, with the pointer where it was: a gesture option that
        // changed is no reason for the tooltip to go (a new chart starts with no hover)
        const hover =
            previous?.context.model === model
                ? previous?.context.engine.get("hover")
                : null;
        if (hover) engine.run("hover-at", { x: hover.x, y: hover.y });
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

    // rows with other values of the same series: the store and the axes take them, before the
    // controlled values and the first paint
    React.useLayoutEffect(() => {
        if (source) chartSource.commit(source, model);
    }, [source, model]);
    // the app's own names, for the parts that label a column with them (the data table): the
    // rows' fields, and the axis ids the document gave (not the ones the model made up)
    const givenDocument = givenModel ? undefined : (source?.document ?? input);
    const names = React.useMemo((): ColumnNames | null => {
        if (!givenDocument) return null;
        const axes = new Set<string>();
        for (const axis of givenDocument.axes ?? []) {
            if (axis.id !== undefined) axes.add(axis.id);
        }
        if (!source) return { fields: null, axes };
        const along = new Map<string, string>();
        source.document.series.forEach((entry, index) => {
            const spec = source.spec.series[index];
            if (entry.id === undefined || !spec) return;
            along.set(
                entry.id,
                entry.orientation === "horizontal" ? spec.y : spec.x,
            );
        });
        return { fields: along, axes };
    }, [source, givenDocument]);
    const issues = source?.issues ?? NO_ISSUES;
    const reported = React.useRef(NO_ISSUES);
    const onIssuesRef = React.useRef(onIssues);
    onIssuesRef.current = onIssues;
    React.useEffect(() => {
        if (issues === reported.current) return;
        const changed = issues.length > 0 || reported.current.length > 0;
        reported.current = issues;
        if (changed) onIssuesRef.current?.(issues);
    }, [issues]);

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
        onFocusChange,
        onCommit,
    });
    callbacks.current = {
        onViewportChange,
        onHiddenSeriesChange,
        onSelectionChange,
        onBrushChange,
        onFocusedPointChange,
        onFocusChange,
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
                    onFocusChange,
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
                if (
                    onFocusChange &&
                    (event.before.focusedPoint !== event.after.focusedPoint ||
                        event.before.focusedSeriesId !==
                            event.after.focusedSeriesId)
                ) {
                    onFocusChange(model.get("focus"), event);
                }
            }),
        [model],
    );

    return (
        <ChartContext.Provider value={context}>
            <FormatContext.Provider value={format}>
                <ColumnNamesContext.Provider value={names}>
                    <RootElement
                        {...rest}
                        dir={dir}
                        invalid={issues.length > 0}
                        aspect={aspect}
                        width={width}
                        height={height}
                    >
                        {children}
                        {announce ? (
                            <ChartLiveRegion
                                format={announce as AnnounceFormatter}
                                style={HIDDEN_REGION}
                            />
                        ) : null}
                    </RootElement>
                </ColumnNamesContext.Provider>
            </FormatContext.Provider>
        </ChartContext.Provider>
    );
}

/** The root's element, inside the context its state is read from. */
function RootElement(
    props: HtmlPartProps<ChartRootState, HTMLDivElement> & {
        dir: Direction | undefined;
        invalid: boolean;
        aspect: number | undefined;
        width: number | string | undefined;
        height: number | string | undefined;
        children?: React.ReactNode;
    },
) {
    const { dir, invalid, aspect, width, height, children, ...rest } = props;
    const zoomed = useModelValue(
        (state) => Object.keys(state.viewport).length > 0,
    );
    const gesture = useChartGesture();
    const state: ChartRootState = { zoomed, ...gesture, invalid };
    return useRenderElement("div", rest, {
        state,
        props: {
            ...dataAttributes({
                "charts-part": "root",
                zoomed,
                panning: gesture.panning,
                brushing: gesture.brushing,
                zooming: gesture.zooming,
                invalid,
            }),
            dir,
            children,
        },
        // its size, when the app gives one as props: structure, like its position
        style: {
            position: "relative",
            ...(aspect !== undefined && aspect > 0
                ? { aspectRatio: String(aspect) }
                : {}),
            ...(width !== undefined ? { width } : {}),
            ...(height !== undefined ? { height } : {}),
        },
    });
}
