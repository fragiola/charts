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
    type ChartSource,
    type ChartTypes,
    type CommandEvent,
    chartDataTable,
    chartRoot,
    chartSource,
    createChartData,
    createDataTable,
    type DataTable,
    type Direction,
    type Insets,
    type NavigationOptions,
    type PointRef,
    type SeriesSpec,
    type Size,
    type TouchAction,
    type ValidationIssue,
    type Viewport,
} from "@fragiola/charts";
import {
    type ComputedRef,
    type CSSProperties,
    computed,
    h,
    onMounted,
    onScopeDispose,
    provide,
    type ShallowRef,
    shallowRef,
    toRaw,
    watch,
} from "vue";
import {
    type ChartChange,
    type ChartContextValue,
    type ChartInternal,
    ChartKey,
    modelValue,
} from "../composables/internal.ts";
import type { ChartFormat } from "../composables/use-chart-format.ts";
import { gestureOf } from "../composables/use-chart-gesture.ts";
import { attachChartRef, type ChartRef } from "../composables/use-chart-ref.ts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive.ts";
import {
    dataAttributes,
    onClient,
    px,
    type RenderSlot,
    renderElement,
} from "../utils/render.ts";
import { ChartLiveRegion } from "./chart-live-region.ts";

/** The root's state. */
export interface ChartRootState {
    /** an axis is zoomed or panned away from its full extent */
    readonly zoomed: boolean;
    readonly panning: boolean;
    readonly brushing: boolean;
    readonly zooming: boolean;
    /** the `rows`, `columns` or `table` cannot draw the `series` asked for (`@issues` says why) */
    readonly invalid: boolean;
}

export interface ChartRootProps<T extends ChartTypes = ChartTypes>
    extends PrimitiveProps {
    /**
     * The chart's document (`version: 1`), or pass `model`. It is followed: a document that is
     * another object **and** differs in content is loaded as a new chart (a new model, so the
     * zoom, the selection and the rest are the new document's). The same object, or another one
     * with the same content, changes nothing. To change one thing of a chart, run a command.
     */
    document?: ChartDocument<T> | undefined;
    /** a model the app created; it wins over `document`. Another model is followed */
    model?: ChartModel<T> | undefined;
    /**
     * the series values, keyed by series id, of a chart given as a `document` or a `model`.
     * Another store is followed. Not with `rows`, `columns` or `table`: the root keeps its own
     */
    data?: ChartData<T> | undefined;
    /**
     * The few-lines path: the app's records, one object per row, drawn by `series`. Rows are
     * followed: other values of the same series update the chart in place, other series are a
     * new chart. Another array with the same content changes nothing; an array changed in place
     * is not seen: give a new one
     */
    rows?: readonly object[] | undefined;
    /** as `rows`, by field: one array per field */
    columns?: { readonly [field: string]: ArrayLike<Cell> } | undefined;
    /** as `rows`, typed by the app: a table of `createDataTable` */
    table?: DataTable | undefined;
    /** the series of `rows`, `columns` or `table`; compared by content */
    series?: readonly SeriesSpec[] | undefined;
    /** set over what is inferred for an axis, by its id (`{ y: { tickCount: 4 } }`) */
    axes?: { readonly [axisId: string]: AxisSpec } | undefined;
    /** the time zone of a chart inferred from rows (an IANA name or `"UTC"`) */
    timeZone?: string | undefined;
    /** `"fixed"` (default) writes each value axis' extent from the rows; `"data"` leaves it to the store */
    extents?: "fixed" | "data" | undefined;
    /** what the default parts write values with; without it they render structure and no value */
    format?: ChartFormat<T> | undefined;
    /** the chart's width over its height: the root takes its container's width and this share as its height */
    aspect?: number | undefined;
    /** the root's width: pixels, or any CSS length */
    width?: number | string | undefined;
    /** the root's height: pixels, or any CSS length */
    height?: number | string | undefined;
    /** frames, timers and size; default: the element's window. Read when the engine is created */
    host?: ChartHost | undefined;
    /** the axis wheel, drag and brush act on (followed) */
    zoomAxisId?: T["axisId"] | undefined;
    /** the axes a brush drag ranges over (followed by value) */
    brushAxisIds?: readonly T["axisId"][] | undefined;
    /** what a plain drag does: `"pan"` (default) or `"brush"`; Shift does the other (followed) */
    dragAction?: "pan" | "brush" | undefined;
    /** the plot's `touch-action` (followed) */
    touchAction?: TouchAction | undefined;
    /** the size the chart is computed for before its element is measured (a server render's) */
    initialSize?: Size | undefined;
    /** a stream's data announcement at most once per this many milliseconds, or `false` */
    announceData?: number | false | undefined;
    /** how the keyboard's focus moves in a model the root creates (followed by value) */
    navigation?: NavigationOptions | undefined;
    /** the plot's keys, remapped. Pass a stable function: a new one makes a new engine */
    keymap?: ChartEngineOptions<T>["keymap"] | undefined;
    /**
     * the app's sentence for each announcement record: with it the root renders a
     * `Chart.LiveRegion` of its own, visually hidden, after its slot
     */
    announce?: AnnounceFormatter<T> | undefined;
    /** a layout of the app's or of a family: it places the marks (followed) */
    layout?: ChartLayout | undefined;
    /** the space kept around the plot for the axes, in pixels (logical sides) */
    insets?: Partial<Insets> | undefined;
    /** the reading direction (default `ltr`): mirrors the x axes */
    dir?: Direction | undefined;
    /** the chart, for the components outside this root: a chart ref of `useChartRef`, or a function */
    chartRef?:
        | ChartRef<T>
        | ((chart: ChartContextValue<T> | null) => void)
        | undefined;
    /** controlled viewport (`v-model:viewport`) */
    viewport?: Viewport | undefined;
    /** uncontrolled: the zoom a model the root creates starts with */
    defaultViewport?: Viewport | undefined;
    /** controlled hidden series (`v-model:hidden-series`) */
    hiddenSeries?: readonly T["seriesId"][] | undefined;
    /** uncontrolled: the series hidden when the root creates its model */
    defaultHiddenSeries?: readonly T["seriesId"][] | undefined;
    /** controlled selection (`v-model:selection`) */
    selection?: readonly PointRef<T>[] | undefined;
    /** uncontrolled: the selection a model the root creates starts with */
    defaultSelection?: readonly PointRef<T>[] | undefined;
    /** controlled brush (`v-model:brush`; `null`: none) */
    brush?: Brush<T> | null | undefined;
    /** uncontrolled: the brush a model the root creates starts with */
    defaultBrush?: Brush<T> | undefined;
    /** controlled keyboard focus (`v-model:focused-point`; `null`: none) */
    focusedPoint?: PointRef<T> | null | undefined;
}

export interface ChartRootSlots extends RenderSlot<ChartRootState> {
    /** the chart: `Chart.Plot`, `Chart.Tooltip`, `Chart.Legend`, the app's own elements */
    default?: SlotFunction<Record<never, never>>;
}

/**
 * The events of `Chart.Root`: the controlled values for `v-model:viewport`,
 * `v-model:hidden-series`, `v-model:selection`, `v-model:brush` and `v-model:focused-point`
 * (`update:*`), the same changes with their command event (`@viewport-change`, ...), every
 * commit (`@commit`) and the rows' issues (`@issues`).
 */
export type ChartRootEmits<T extends ChartTypes = ChartTypes> = {
    "update:viewport": (viewport: Viewport) => void;
    /** every commit's viewport (gesture steps included) */
    viewportChange: (viewport: Viewport, event: CommandEvent<T>) => void;
    "update:hiddenSeries": (hiddenSeries: readonly T["seriesId"][]) => void;
    /** every commit that shows or hides a series */
    hiddenSeriesChange: (
        hiddenSeries: readonly T["seriesId"][],
        event: CommandEvent<T>,
    ) => void;
    "update:selection": (selection: readonly PointRef<T>[]) => void;
    /** every commit's selection */
    selectionChange: (
        selection: readonly PointRef<T>[],
        event: CommandEvent<T>,
    ) => void;
    "update:brush": (brush: Brush<T> | null) => void;
    /** every commit's brush (a brush drag's steps included) */
    brushChange: (brush: Brush<T> | null, event: CommandEvent<T>) => void;
    "update:focusedPoint": (point: PointRef<T> | null) => void;
    /** every commit that moves the keyboard's focused point */
    focusedPointChange: (
        point: PointRef<T> | null,
        event: CommandEvent<T>,
    ) => void;
    /** every commit that moves the keyboard's focus, at any level */
    focusChange: (focus: ChartFocus<T>, event: CommandEvent<T>) => void;
    /** every commit */
    commit: (event: CommandEvent<T>) => void;
    /**
     * why the rows cannot draw the series: the chart is then empty (`data-invalid`), never
     * thrown. Emitted when the issues change, with an empty list when they are gone
     */
    issues: (issues: readonly ValidationIssue[]) => void;
};

const ROOT_PROPS = [
    "document",
    "model",
    "data",
    "rows",
    "columns",
    "table",
    "series",
    "axes",
    "timeZone",
    "extents",
    "format",
    "aspect",
    "width",
    "height",
    "host",
    "zoomAxisId",
    "brushAxisIds",
    "dragAction",
    "touchAction",
    "initialSize",
    "announceData",
    "navigation",
    "keymap",
    "announce",
    "layout",
    "insets",
    "dir",
    "chartRef",
    "viewport",
    "defaultViewport",
    "hiddenSeries",
    "defaultHiddenSeries",
    "selection",
    "defaultSelection",
    "brush",
    "defaultBrush",
    "focusedPoint",
    "as",
] as const satisfies readonly (keyof ChartRootProps)[];

const ROOT_EMITS = [
    "update:viewport",
    "viewportChange",
    "update:hiddenSeries",
    "hiddenSeriesChange",
    "update:selection",
    "selectionChange",
    "update:brush",
    "brushChange",
    "update:focusedPoint",
    "focusedPointChange",
    "focusChange",
    "commit",
    "issues",
] as const;

/**
 * The root's own live region (`announce`) is in the page for assistive technology only: a
 * one-pixel box that clips its text. An app that wants to show the sentences renders its own
 * `Chart.LiveRegion`.
 */
const HIDDEN_REGION: CSSProperties = {
    position: "absolute",
    width: "1px",
    height: "1px",
    overflow: "hidden",
};

/** What stands for the document in the model's key while the chart is made from rows. */
const FROM_ROWS = "\u0000rows";
const NO_ISSUES: readonly ValidationIssue[] = Object.freeze([]);
const EMPTY_DOCUMENT: ChartDocument = { version: 1, axes: [], series: [] };
const CHANGES: readonly ChartChange[] = [
    "view",
    "hover",
    "gesture",
    "focus",
    "announcement",
    "model",
    "data",
];

const sameKey = (a: readonly unknown[], b: readonly unknown[]) =>
    a.length === b.length &&
    a.every((value, index) => Object.is(value, b[index]));

/** What a model is made from, and what an engine is: a change of one makes a new one. */
interface Held {
    readonly context: ChartContextValue;
    readonly modelKey: readonly unknown[];
    readonly engineKey: readonly unknown[];
    /** the last `document` prop compared, and the content of the one the model was made from */
    readonly document: ChartDocument | undefined;
    readonly documentJson: string | undefined;
}

/** The root's props as its implementation reads them: ids are strings inside. */
type RootProps = ChartRootProps<ChartTypes>;

/**
 * `Chart.Root`: a chart. Creates the model and the engine and gives them to every part. A `div`,
 * the positioning context of the plot and the tooltip, as wide as its container.
 *
 * The chart is the app's `document` (or `model`) with its `data` store, or, in a few lines, the
 * app's `rows` and the `series` that read them:
 *
 * ```vue
 * <Chart.Root :rows="sales" :series="[{ kind: 'line', x: 'month', y: 'revenue' }]" :aspect="2">
 *     <Chart.Plot aria-label="Revenue per month">
 *         <Chart.Series />
 *         <Chart.Axis axis-id="x" />
 *         <Chart.Axis axis-id="y" />
 *     </Chart.Plot>
 * </Chart.Root>
 * ```
 */
export const ChartRoot: ChartComponent<
    ChartRootProps,
    ChartRootSlots,
    ChartRootEmits
> = definePrimitive<ChartRootProps, ChartRootSlots, ChartRootEmits>(
    "Root",
    ROOT_PROPS,
    (rootProps, { attrs, slots, emit }) => {
        const props = rootProps as RootProps;
        // read without being followed: what is read only when a model or an engine is made
        const once = toRaw(props);

        // The few-lines path: a table of the app's rows, and the document and the store inferred
        // from it, made again only for another content (`chartSource`).
        const fromRows = computed(
            () =>
                (props.table ?? props.rows ?? props.columns) !== undefined &&
                !props.model &&
                props.document === undefined,
        );
        let tableOf: { from: unknown; table: DataTable } | null = null;
        let lastSource: ChartSource | undefined;
        const source = computed((): ChartSource | undefined => {
            if (!fromRows.value) return undefined;
            const input = toRaw(props.table ?? props.rows ?? props.columns);
            if (!tableOf || tableOf.from !== input) {
                tableOf = {
                    from: input,
                    table: props.table
                        ? toRaw(props.table)
                        : createDataTable(input as readonly object[]),
                };
            }
            lastSource = chartSource.next(
                {
                    table: tableOf.table,
                    series: toRaw(props.series),
                    axes: toRaw(props.axes),
                    timeZone: props.timeZone,
                    extents: props.extents,
                },
                lastSource,
            );
            return lastSource;
        });
        // a chart with no store of the app's has one of its own (empty unless made from rows)
        let ownData: ChartData | null = null;
        const data = computed((): ChartData => {
            const given = source.value?.data ?? props.data;
            if (given) return toRaw(given);
            if (!ownData) ownData = createChartData();
            return ownData;
        });
        const insets = computed(() => {
            const sides = chartRoot.insets(toRaw(props.insets), fromRows.value);
            return `${sides.top},${sides.bottom},${sides.start},${sides.end}`;
        });
        const insetsOf = (key: string): Insets => {
            const [top = 0, bottom = 0, start = 0, end = 0] = key
                .split(",")
                .map(Number);
            return { top, bottom, start, end };
        };

        // The model and the engine are held across renders and made again only for a change of
        // what they are made from. Making them has no effect outside them (an engine subscribes
        // to nothing until something reads it).
        let held: Held | null = null;
        const current = computed((): ChartContextValue => {
            const previous = held;
            const givenModel = toRaw(props.model);
            const input = toRaw(props.document);
            const store = data.value;
            const from = source.value;
            let documentJson = previous?.documentJson;
            if (from) {
                // rows: the model is its store's, and other values are set on it
                documentJson = FROM_ROWS;
            } else if (
                !givenModel &&
                (!previous || input !== previous.document)
            ) {
                documentJson = JSON.stringify(input ?? EMPTY_DOCUMENT);
            }
            const navigation = props.navigation;
            const layout = toRaw(props.layout);
            const modelKey = [
                givenModel,
                givenModel ? undefined : documentJson,
                store,
                layout,
                givenModel ? undefined : (navigation?.wrap ?? false),
                givenModel ? undefined : (navigation?.remember ?? false),
            ];
            const engineKey = [
                props.zoomAxisId,
                props.brushAxisIds?.join("\u0000"),
                props.dragAction,
                props.touchAction,
                props.keymap,
            ];
            if (
                previous &&
                sameKey(previous.modelKey, modelKey) &&
                sameKey(previous.engineKey, engineKey)
            ) {
                // the same content in another object: remembered, so it is not compared again
                if (previous.document !== input) {
                    held = { ...previous, document: input };
                }
                return previous.context;
            }
            let model = previous?.context.model;
            if (!previous || !sameKey(previous.modelKey, modelKey)) {
                model =
                    givenModel ??
                    chartRoot.createModel(
                        from?.document ?? input ?? EMPTY_DOCUMENT,
                        {
                            data: store,
                            layout,
                            navigation: toRaw(navigation),
                            defaults: {
                                viewport: toRaw(once.defaultViewport),
                                hiddenSeries: toRaw(once.defaultHiddenSeries),
                                selection: toRaw(once.defaultSelection),
                                brush: toRaw(once.defaultBrush),
                            },
                        },
                    );
            }
            const engine: ChartEngine = chartRoot.createEngine({
                model: model as ChartModel,
                data: store,
                host: once.host,
                zoomAxisId: props.zoomAxisId,
                brushAxisIds: toRaw(props.brushAxisIds),
                dragAction: props.dragAction,
                touchAction: props.touchAction,
                layout,
                announceData: once.announceData,
                keymap: props.keymap as ChartEngineOptions["keymap"],
                insets: insetsOf(insets.value),
                direction: once.dir ?? "ltr",
                initialSize: chartRoot.initialSize({
                    initialSize: once.initialSize,
                    width: once.width,
                    height: once.height,
                    aspect: once.aspect,
                }),
                previous: previous?.context,
            });
            held = {
                context: { model: model as ChartModel, engine, data: store },
                modelKey,
                engineKey,
                document: input,
                documentJson,
            };
            return held.context;
        });

        // the app's own names, for the parts that label a column with them (the data table): the
        // rows' fields, and the axis ids the document gave (not the ones the model made up)
        const names = computed(() =>
            chartDataTable.names(
                props.model
                    ? undefined
                    : (source.value?.document ?? toRaw(props.document)),
                source.value,
            ),
        );

        // one subscription per root: a counter per kind of change, which the parts' reads follow
        const ticks = Object.fromEntries(
            CHANGES.map((change) => [change, shallowRef(0)]),
        ) as unknown as { [K in ChartChange]: ShallowRef<number> };
        const internal: ChartInternal = {
            current: current as ComputedRef<ChartContextValue> &
                ChartInternal["current"],
            ticks,
            format: () => toRaw(props.format) as ChartFormat | undefined,
            names: () => names.value,
        };
        provide(ChartKey, internal);

        // on the client only: a server render never subscribes to a model other requests may share
        onClient(() => {
            const stop = watch(
                current,
                ({ model, engine, data: store }, _, onCleanup) => {
                    const stopEngine = engine.subscribe((change) => {
                        ticks[change].value++;
                    });
                    const stopModel = model.subscribe(() => {
                        ticks.model.value++;
                    });
                    const stopData = store.subscribe(() => {
                        ticks.data.value++;
                    });
                    onCleanup(() => {
                        stopEngine();
                        stopModel();
                        stopData();
                    });
                },
                { immediate: true },
            );
            onScopeDispose(stop);
        });

        // the insets and the direction, before the next render: the first view has them already
        watch(
            [() => current.value.engine, insets, () => props.dir ?? "ltr"],
            ([engine, key, direction]) => {
                engine.adapter.setLayout({
                    insets: insetsOf(key),
                    direction,
                });
            },
        );

        // rows with other values of the same series: the store and the axes take them
        watch(
            [source, () => current.value.model],
            ([from, model]) => {
                if (from) chartSource.commit(from, model);
            },
            { immediate: true },
        );

        const issues = computed(() => source.value?.issues ?? NO_ISSUES);
        onClient(() => {
            let reported = NO_ISSUES;
            const stop = watch(
                issues,
                (next) => {
                    if (next === reported) return;
                    const changed = next.length > 0 || reported.length > 0;
                    reported = next;
                    if (changed) emit("issues", next);
                },
                { immediate: true },
            );
            onScopeDispose(stop);
        });

        // the controlled values (semi-controlled: a gesture commits first, the app's next value
        // wins), once mounted, as React's layout effects: a server render shows the model's state
        const controlled = {
            viewport: () => toRaw(props.viewport),
            hiddenSeries: () => toRaw(props.hiddenSeries),
            selection: () => toRaw(props.selection),
            brush: () => toRaw(props.brush),
            focusedPoint: () => toRaw(props.focusedPoint),
        } as const;
        for (const [name, read] of Object.entries(controlled)) {
            watch([() => current.value.model, read], ([model, value]) => {
                chartRoot.apply(model, { [name]: value });
            });
        }

        // the chart ref, while mounted
        onClient(() => {
            let detach = () => {};
            const stop = watch(
                [() => props.chartRef, current],
                ([ref, chart]) => {
                    detach();
                    detach = attachChartRef(
                        ref as Parameters<typeof attachChartRef>[0],
                        chart,
                    );
                },
                { immediate: true },
            );
            onScopeDispose(() => {
                stop();
                detach();
            });
        });

        // once mounted: the controlled values the root mounts with, then the change events on
        // every commit, in the order of React's layout effects: the values the app mounts with
        // are its own, so applying them emits no `update:*`, change event or `commit` (a later
        // value of the app's does, as in React)
        onMounted(() => {
            chartRoot.apply(current.value.model, {
                viewport: controlled.viewport(),
                hiddenSeries: controlled.hiddenSeries(),
                selection: controlled.selection(),
                brush: controlled.brush(),
                focusedPoint: controlled.focusedPoint(),
            });
            const stop = watch(
                () => current.value.model,
                (model, _, onCleanup) => {
                    onCleanup(
                        model.subscribe((event) => {
                            emit("commit", event);
                            const changes = chartRoot.changes(event, model);
                            if (changes.viewport) {
                                emit("update:viewport", changes.viewport);
                                emit("viewportChange", changes.viewport, event);
                            }
                            if (changes.hiddenSeries) {
                                emit(
                                    "update:hiddenSeries",
                                    changes.hiddenSeries,
                                );
                                emit(
                                    "hiddenSeriesChange",
                                    changes.hiddenSeries,
                                    event,
                                );
                            }
                            if (changes.selection) {
                                emit("update:selection", changes.selection);
                                emit(
                                    "selectionChange",
                                    changes.selection,
                                    event,
                                );
                            }
                            if (changes.brush !== undefined) {
                                emit("update:brush", changes.brush);
                                emit("brushChange", changes.brush, event);
                            }
                            if (changes.focusedPoint !== undefined) {
                                emit(
                                    "update:focusedPoint",
                                    changes.focusedPoint,
                                );
                                emit(
                                    "focusedPointChange",
                                    changes.focusedPoint,
                                    event,
                                );
                            }
                            if (changes.focus) {
                                emit("focusChange", changes.focus, event);
                            }
                        }),
                    );
                },
                { immediate: true },
            );
            onScopeDispose(stop);
        });

        const zoomed = modelValue(
            internal,
            (state) => Object.keys(state.viewport).length > 0,
        );
        const gesture = gestureOf(internal);

        return () => {
            const invalid = issues.value.length > 0;
            const { panning, brushing, zooming } = gesture.value;
            const state: ChartRootState = {
                zoomed: zoomed.value,
                panning,
                brushing,
                zooming,
                invalid,
            };
            const { aspect, width, height, announce } = props;
            const style: CSSProperties = { position: "relative" };
            if (aspect !== undefined && aspect > 0) {
                style.aspectRatio = String(aspect);
            }
            if (width !== undefined) style.width = px(width);
            if (height !== undefined) style.height = px(height);
            return renderElement({
                tag: "div",
                as: props.as,
                attrs,
                render: slots.render,
                state,
                props: {
                    ...dataAttributes({
                        "charts-part": "root",
                        zoomed: state.zoomed,
                        panning,
                        brushing,
                        zooming,
                        invalid,
                    }),
                    dir: props.dir,
                },
                style,
                children: () => [
                    slots.default?.({}),
                    announce
                        ? h(ChartLiveRegion, {
                              format: announce as AnnounceFormatter,
                              style: HIDDEN_REGION,
                          })
                        : null,
                ],
            });
        };
    },
    { emits: ROOT_EMITS },
);
