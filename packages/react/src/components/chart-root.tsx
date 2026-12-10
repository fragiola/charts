import {
    type Annotation,
    type AnnounceFormatter,
    type AxisSpec,
    type Brush,
    type Cell,
    type ChartData,
    type ChartDocument,
    type ChartEngineOptions,
    type ChartFocus,
    type ChartHost,
    type ChartLayout,
    type ChartModel,
    type ChartRootHeld,
    type ChartTypes,
    type CommandEvent,
    chartRoot,
    chartSource,
    type DataTable,
    type Direction,
    type Insets,
    type NavigationOptions,
    type PointRef,
    type RowWithFields,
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
    type ChartExportRegistry,
    ColumnNamesContext,
    createExportRegistry,
    ExportRegistryContext,
    useModelValue,
} from "../hooks/internal.ts";
import { type ChartFormat, FormatContext } from "../hooks/use-chart-format.ts";
import { useChartGesture } from "../hooks/use-chart-gesture.ts";
import { attachChartRef, type ChartRef } from "../hooks/use-chart-ref.ts";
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

interface ChartRootOwnProps<
    T extends ChartTypes = ChartTypes,
    Row extends object = object,
    F extends string = string,
> {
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
     *
     * Typed by the rows: a field a `series` names (`x`, `y`, `base`, `size`) that the rows' type
     * does not have is a compile error here (series typed with any `string`, `SeriesSpec[]`,
     * check nothing)
     */
    rows?: readonly RowWithFields<Row, F>[];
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
     * fine. `defineSeries<Row>()` types a list kept apart from its rows
     */
    series?: readonly SeriesSpec<F>[];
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
     * controlled annotations (`[]`: none): brought by `annotation.*` commands in one batch when
     * they differ from the model's, and the ones a model the root creates starts with
     */
    annotations?: readonly Annotation<T>[];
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

export type ChartRootProps<
    T extends ChartTypes = ChartTypes,
    Row extends object = object,
    F extends string = string,
> = ChartRootOwnProps<T, Row, F> &
    HtmlPartProps<
        ChartRootState,
        HTMLDivElement,
        keyof ChartRootOwnProps | "dir"
    >;

const NO_ISSUES: readonly ValidationIssue[] = Object.freeze([]);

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
export function ChartRoot<
    T extends ChartTypes = ChartTypes,
    Row extends object = object,
    F extends string = string,
>(props: ChartRootProps<T, Row, F>): React.ReactElement {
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
        annotations,
        focusedPoint,
        onFocusedPointChange,
        onFocusChange,
        onCommit,
        children,
        ...rest
    } = props as unknown as ChartRootProps;

    const direction = dir ?? "ltr";

    // The model and the engine are held across renders and made again only for a change of
    // what they are made from (`chartRoot.next`). Making them has no effect outside them (an
    // engine subscribes to nothing until a part reads it), so a render React throws away leaves
    // nothing behind.
    const held = React.useRef<ChartRootHeld | undefined>(undefined);
    held.current = chartRoot.next(
        {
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
            layout,
            navigation,
            insets,
            zoomAxisId,
            brushAxisIds,
            dragAction,
            touchAction,
            keymap,
            made: () => ({
                defaults: {
                    viewport: defaultViewport,
                    hiddenSeries: defaultHiddenSeries,
                    selection: defaultSelection,
                    brush: defaultBrush,
                    annotations,
                },
                host,
                announceData,
                direction,
                initialSize,
                width,
                height,
                aspect,
            }),
        },
        held.current,
    );
    const { chart: context, source, names, issues } = held.current;
    const [registry] = React.useState(createExportRegistry);
    const { top, bottom, start, end } = held.current.insets;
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
        chartRoot.apply(model, { viewport });
    }, [model, viewport]);
    React.useLayoutEffect(() => {
        chartRoot.apply(model, { hiddenSeries });
    }, [model, hiddenSeries]);
    React.useLayoutEffect(() => {
        chartRoot.apply(model, { selection });
    }, [model, selection]);
    React.useLayoutEffect(() => {
        chartRoot.apply(model, { brush });
    }, [model, brush]);
    React.useLayoutEffect(() => {
        chartRoot.apply(model, { focusedPoint });
    }, [model, focusedPoint]);
    React.useLayoutEffect(() => {
        chartRoot.apply(model, { annotations });
    }, [model, annotations]);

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
                const changes = chartRoot.changes(event, model);
                if (changes.viewport)
                    onViewportChange?.(changes.viewport, event);
                if (changes.hiddenSeries) {
                    onHiddenSeriesChange?.(changes.hiddenSeries, event);
                }
                if (changes.selection) {
                    onSelectionChange?.(changes.selection, event);
                }
                if (changes.brush !== undefined) {
                    onBrushChange?.(changes.brush, event);
                }
                if (changes.focusedPoint !== undefined) {
                    onFocusedPointChange?.(changes.focusedPoint, event);
                }
                if (changes.focus) onFocusChange?.(changes.focus, event);
            }),
        [model],
    );

    return (
        <ChartContext.Provider value={context}>
            <FormatContext.Provider value={format}>
                <ColumnNamesContext.Provider value={names}>
                    <RootElement
                        {...rest}
                        registry={registry}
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

/** Keeps the root's element in its export registry while it is mounted. */
const registryRef =
    (registry: ChartExportRegistry) => (element: HTMLDivElement | null) => {
        registry.element.current = element;
        return () => {
            if (registry.element.current === element) {
                registry.element.current = null;
            }
        };
    };

/** The root's element, inside the context its state is read from. */
function RootElement(
    props: HtmlPartProps<ChartRootState, HTMLDivElement> & {
        registry: ChartExportRegistry;
        dir: Direction | undefined;
        invalid: boolean;
        aspect: number | undefined;
        width: number | string | undefined;
        height: number | string | undefined;
        children?: React.ReactNode;
    },
) {
    const { registry, dir, invalid, aspect, width, height, children, ...rest } =
        props;
    const attach = React.useMemo(() => registryRef(registry), [registry]);
    const exported = (
        <ExportRegistryContext.Provider value={registry}>
            {children}
        </ExportRegistryContext.Provider>
    );
    const zoomed = useModelValue(
        (state) => Object.keys(state.viewport).length > 0,
    );
    const gesture = useChartGesture();
    const state: ChartRootState = { zoomed, ...gesture, invalid };
    return useRenderElement("div", rest, {
        state,
        ref: attach as React.Ref<Element>,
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
            children: exported,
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
