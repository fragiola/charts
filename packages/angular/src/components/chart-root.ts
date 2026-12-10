import {
    ApplicationRef,
    Component,
    computed,
    ErrorHandler,
    effect,
    forwardRef,
    inject,
    input,
    type OnInit,
    output,
    type Signal,
    signal,
    untracked,
    type WritableSignal,
} from "@angular/core";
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
    type ChartTableNames,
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
import type { ChartFormat } from "../inject/inject-chart-format.ts";
import { chartGesture } from "../inject/inject-chart-gesture.ts";
import { attachChartRef, type ChartRef } from "../inject/inject-chart-ref.ts";
import {
    CHART_INTERNAL,
    type ChartChange,
    type ChartContextValue,
    type ChartInternal,
    modelValue,
} from "../inject/internal.ts";
import {
    attributeValues,
    bindAttributes,
    dataAttributes,
} from "../utils/bind-attributes.ts";
import { bindStructuralStyle, px } from "../utils/bind-structural-style.ts";
import { injectHost, onDestroy, optionalNumber } from "../utils/host.ts";
import { ChartLiveRegion } from "./chart-live-region.ts";

/** The root's state. */
export interface ChartRootState {
    /** an axis is zoomed or panned away from its full extent */
    readonly zoomed: boolean;
    readonly panning: boolean;
    readonly brushing: boolean;
    readonly zooming: boolean;
    /** the `rows`, `columns` or `table` cannot draw the `series` asked for (`(issues)` says why) */
    readonly invalid: boolean;
}

/**
 * A change of a controlled value with the command that made it: what a `(…ChangeDetails)` output
 * emits (React's `onViewportChange(viewport, event)`).
 */
export interface ChartChangeDetails<V, T extends ChartTypes = ChartTypes> {
    /** the new value */
    readonly value: V;
    /** the commit that changed it */
    readonly event: CommandEvent<T>;
}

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

const insetsOf = (key: string): Insets => {
    const [top = 0, bottom = 0, start = 0, end = 0] = key
        .split(",")
        .map(Number);
    return { top, bottom, start, end };
};

/** What a model is made from, and what an engine is: a change of one makes a new one. */
interface Held {
    readonly context: ChartContextValue;
    readonly modelKey: readonly unknown[];
    readonly engineKey: readonly unknown[];
    /** the last `document` compared, and the content of the one the model was made from */
    readonly document: ChartDocument | undefined;
    readonly documentJson: string | undefined;
}

/**
 * `[chartRoot]`: a chart, on the app's own element (a `div`). Creates the model and the engine and
 * gives them to every part inside it; the positioning context of the plot and the tooltip, as wide
 * as its container.
 *
 * The chart is the app's `document` (or `model`) with its `data` store, or, in a few lines, the
 * app's `rows` and the `series` that read them:
 *
 * ```html
 * <div chartRoot [rows]="sales" [series]="[{ kind: 'line', x: 'month', y: 'revenue' }]" aspect="2">
 *     <svg chartPlot aria-label="Revenue per month">
 *         <svg:g chartSeries />
 *         <svg:g chartAxis axisId="x" />
 *         <svg:g chartAxis axisId="y" />
 *     </svg>
 * </div>
 * ```
 *
 * It renders a change of the chart before the next task: after a commit or an engine change it
 * ticks the application in a microtask, once per root and task (zoneless Angular would render it
 * in a later task), and an error of that render goes to the app's `ErrorHandler`.
 */
@Component({
    selector: "[chartRoot]",
    exportAs: "chartRoot",
    imports: [ChartLiveRegion],
    providers: [
        {
            provide: CHART_INTERNAL,
            useFactory: (): ChartInternal =>
                inject(forwardRef(() => ChartRoot)) as unknown as ChartInternal,
        },
    ],
    template: `<ng-content />@if (announcer(); as format) {<div chartLiveRegion [format]="format" style="position: absolute; width: 1px; height: 1px; overflow: hidden"></div>}`,
})
export class ChartRoot<T extends ChartTypes = ChartTypes> implements OnInit {
    /**
     * The chart's document (`version: 1`), or give `model`. It is followed: a document that is
     * another object **and** differs in content is loaded as a new chart (a new model). The same
     * object, or another one with the same content, changes nothing. To change one thing of a
     * chart, run a command.
     */
    readonly document = input<ChartDocument<T> | undefined>();
    /** a model the app created; it wins over `document`. Another model is followed */
    readonly model = input<ChartModel<T> | undefined>();
    /** the series values, keyed by series id, of a chart given as a `document` or a `model` */
    readonly data = input<ChartData<T> | undefined>();
    /**
     * The few-lines path: the app's records, one object per row, drawn by `series`. Other values
     * of the same series update the chart in place, other series are a new chart. Another array
     * with the same content changes nothing; an array changed in place is not seen: give a new one
     */
    readonly rows = input<readonly object[] | undefined>();
    /** as `rows`, by field: one array per field */
    readonly columns = input<
        { readonly [field: string]: ArrayLike<Cell> } | undefined
    >();
    /** as `rows`, typed by the app: a table of `createDataTable` */
    readonly table = input<DataTable | undefined>();
    /** the series of `rows`, `columns` or `table`; compared by content */
    readonly series = input<readonly SeriesSpec[] | undefined>();
    /** set over what is inferred for an axis, by its id (`{ y: { tickCount: 4 } }`) */
    readonly axes = input<
        { readonly [axisId: string]: AxisSpec } | undefined
    >();
    /** the time zone of a chart inferred from rows (an IANA name or `"UTC"`) */
    readonly timeZone = input<string | undefined>();
    /** `"fixed"` (default) writes each value axis' extent from the rows; `"data"` leaves it to the store */
    readonly extents = input<"fixed" | "data" | undefined>();
    /** what the default parts write values with; without it they render structure and no value */
    readonly format = input<ChartFormat<T> | undefined>();
    /** the chart's width over its height (`aspect="2"`): the root takes its container's width and this share as its height */
    readonly aspect = input<number | undefined, unknown>(undefined, {
        transform: optionalNumber,
    });
    /** the root's width: pixels, or any CSS length */
    readonly width = input<number | string | undefined>();
    /** the root's height: pixels, or any CSS length */
    readonly height = input<number | string | undefined>();
    /** frames, timers and size; default: the element's window. Read when the engine is created */
    readonly host = input<ChartHost | undefined>();
    /** the axis wheel, drag and brush act on (followed) */
    readonly zoomAxisId = input<T["axisId"] | undefined>();
    /** the axes a brush drag ranges over (followed by value) */
    readonly brushAxisIds = input<readonly T["axisId"][] | undefined>();
    /** what a plain drag does: `"pan"` (default) or `"brush"`; Shift does the other (followed) */
    readonly dragAction = input<"pan" | "brush" | undefined>();
    /** the plot's `touch-action` (followed) */
    readonly touchAction = input<TouchAction | undefined>();
    /** the size the chart is computed for before its element is measured */
    readonly initialSize = input<Size | undefined>();
    /** a stream's data announcement at most once per this many milliseconds, or `false` */
    readonly announceData = input<number | false | undefined>();
    /** how the keyboard's focus moves in a model the root creates (followed by value) */
    readonly navigation = input<NavigationOptions | undefined>();
    /** the plot's keys, remapped. Give a stable function: a new one makes a new engine */
    readonly keymap = input<ChartEngineOptions<T>["keymap"] | undefined>();
    /**
     * the app's sentence for each announcement record: with it the root renders a
     * `[chartLiveRegion]` of its own, visually hidden, after its content
     */
    readonly announce = input<AnnounceFormatter<T> | undefined>();
    /** a layout of the app's or of a family: it places the marks (followed) */
    readonly layout = input<ChartLayout | undefined>();
    /** the space kept around the plot for the axes, in pixels (logical sides) */
    readonly insets = input<Partial<Insets> | undefined>();
    /** the reading direction (default `ltr`): mirrors the x axes */
    readonly dir = input<Direction | undefined>();
    /** the chart, for the components outside this root: a chart ref of `injectChartRef`, or a function */
    readonly chartRef = input<
        ChartRef<T> | ((chart: ChartContextValue<T> | null) => void) | undefined
    >();
    /** controlled viewport (`[(viewport)]`) */
    readonly viewport = input<Viewport | undefined>();
    /** uncontrolled: the zoom a model the root creates starts with */
    readonly defaultViewport = input<Viewport | undefined>();
    /** controlled hidden series (`[(hiddenSeries)]`) */
    readonly hiddenSeries = input<readonly T["seriesId"][] | undefined>();
    /** uncontrolled: the series hidden when the root creates its model */
    readonly defaultHiddenSeries = input<
        readonly T["seriesId"][] | undefined
    >();
    /** controlled selection (`[(selection)]`) */
    readonly selection = input<readonly PointRef<T>[] | undefined>();
    /** uncontrolled: the selection a model the root creates starts with */
    readonly defaultSelection = input<readonly PointRef<T>[] | undefined>();
    /** controlled brush (`[(brush)]`; `null`: none) */
    readonly brush = input<Brush<T> | null | undefined>();
    /** uncontrolled: the brush a model the root creates starts with */
    readonly defaultBrush = input<Brush<T> | undefined>();
    /** controlled keyboard focus (`[(focusedPoint)]`; `null`: none) */
    readonly focusedPoint = input<PointRef<T> | null | undefined>();

    /** every commit's viewport (gesture steps included): `[(viewport)]` */
    readonly viewportChange = output<Viewport>();
    /** the same, with the command event */
    readonly viewportChangeDetails = output<ChartChangeDetails<Viewport, T>>();
    /** every commit that shows or hides a series: `[(hiddenSeries)]` */
    readonly hiddenSeriesChange = output<readonly T["seriesId"][]>();
    readonly hiddenSeriesChangeDetails =
        output<ChartChangeDetails<readonly T["seriesId"][], T>>();
    /** every commit's selection: `[(selection)]` */
    readonly selectionChange = output<readonly PointRef<T>[]>();
    readonly selectionChangeDetails =
        output<ChartChangeDetails<readonly PointRef<T>[], T>>();
    /** every commit's brush (a brush drag's steps included): `[(brush)]` */
    readonly brushChange = output<Brush<T> | null>();
    readonly brushChangeDetails =
        output<ChartChangeDetails<Brush<T> | null, T>>();
    /** every commit that moves the keyboard's focused point: `[(focusedPoint)]` */
    readonly focusedPointChange = output<PointRef<T> | null>();
    readonly focusedPointChangeDetails =
        output<ChartChangeDetails<PointRef<T> | null, T>>();
    /** every commit that moves the keyboard's focus, at any level */
    readonly focusChange = output<ChartChangeDetails<ChartFocus<T>, T>>();
    /** every commit */
    readonly commit = output<CommandEvent<T>>();
    /**
     * why the rows cannot draw the series: the chart is then empty (`data-invalid`), never thrown.
     * Emitted when the issues change, with an empty list when they are gone
     */
    readonly issues = output<readonly ValidationIssue[]>();

    /** The chart now (its model, engine and data): another object for another model or engine. */
    readonly chart: Signal<ChartContextValue<T>>;
    /** The root's state (`#chart="chartRoot"`, `chart.state().zoomed`). */
    readonly state: Signal<ChartRootState>;

    /** @internal */
    readonly current: Signal<ChartContextValue>;
    /** @internal */
    readonly ticks: { readonly [K in ChartChange]: WritableSignal<number> };
    /** @internal */
    readonly chartFormat: Signal<ChartFormat | undefined>;
    /** @internal */
    readonly names: Signal<ChartTableNames | null>;
    /** @internal */
    protected readonly announcer = computed(
        () => this.announce() as AnnounceFormatter | undefined,
    );

    private readonly application = inject(ApplicationRef);
    private readonly errorHandler = inject(ErrorHandler);
    private renderQueued = false;

    constructor() {
        const element = injectHost<HTMLElement>();
        // inside, ids are strings: the registry types only what the app's handlers get
        const props = this as unknown as ChartRoot<ChartTypes>;
        const read = <V>(value: () => V): V => untracked(value);

        // The few-lines path: a table of the app's rows, and the document and the store inferred
        // from it, made again only for another content (`chartSource`).
        const fromRows = computed(
            () =>
                (props.table() ?? props.rows() ?? props.columns()) !==
                    undefined &&
                !props.model() &&
                props.document() === undefined,
        );
        let tableOf: { from: unknown; table: DataTable } | null = null;
        let lastSource: ChartSource | undefined;
        const source = computed((): ChartSource | undefined => {
            if (!fromRows()) return undefined;
            const given = props.table();
            const input = given ?? props.rows() ?? props.columns();
            if (!tableOf || tableOf.from !== input) {
                tableOf = {
                    from: input,
                    table: given ?? createDataTable(input as readonly object[]),
                };
            }
            lastSource = chartSource.next(
                {
                    table: tableOf.table,
                    series: props.series(),
                    axes: props.axes(),
                    timeZone: props.timeZone(),
                    extents: props.extents(),
                },
                lastSource,
            );
            return lastSource;
        });
        // a chart with no store of the app's has one of its own (empty unless made from rows)
        let ownData: ChartData | null = null;
        const data = computed((): ChartData => {
            const given = source()?.data ?? props.data();
            if (given) return given;
            ownData ??= createChartData();
            return ownData;
        });
        const insets = computed(() => {
            const sides = chartRoot.insets(props.insets(), fromRows());
            return `${sides.top},${sides.bottom},${sides.start},${sides.end}`;
        });

        // The model and the engine are held and made again only for a change of what they are
        // made from. Making them has no effect outside them (an engine subscribes to nothing
        // until something reads it).
        let held: Held | null = null;
        const current = computed((): ChartContextValue => {
            const previous = held;
            const givenModel = props.model();
            const input = props.document();
            const store = data();
            const from = source();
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
            const navigation = props.navigation();
            const layout = props.layout();
            const modelKey = [
                givenModel,
                givenModel ? undefined : documentJson,
                store,
                layout,
                givenModel ? undefined : (navigation?.wrap ?? false),
                givenModel ? undefined : (navigation?.remember ?? false),
            ];
            const brushAxisIds = props.brushAxisIds();
            const engineKey = [
                props.zoomAxisId(),
                brushAxisIds?.join("\u0000"),
                props.dragAction(),
                props.touchAction(),
                props.keymap(),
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
            return untracked(() => {
                let model = previous?.context.model;
                if (!previous || !sameKey(previous.modelKey, modelKey)) {
                    model =
                        givenModel ??
                        chartRoot.createModel(
                            from?.document ?? input ?? EMPTY_DOCUMENT,
                            {
                                data: store,
                                layout,
                                navigation,
                                defaults: {
                                    viewport: read(props.defaultViewport),
                                    hiddenSeries: read(
                                        props.defaultHiddenSeries,
                                    ),
                                    selection: read(props.defaultSelection),
                                    brush: read(props.defaultBrush),
                                },
                            },
                        );
                }
                const engine: ChartEngine = chartRoot.createEngine({
                    model: model as ChartModel,
                    data: store,
                    host: read(props.host),
                    zoomAxisId: props.zoomAxisId(),
                    brushAxisIds,
                    dragAction: props.dragAction(),
                    touchAction: props.touchAction(),
                    layout,
                    announceData: read(props.announceData),
                    keymap: props.keymap() as ChartEngineOptions["keymap"],
                    insets: insetsOf(insets()),
                    direction: read(props.dir) ?? "ltr",
                    initialSize: chartRoot.initialSize({
                        initialSize: read(props.initialSize),
                        width: read(props.width),
                        height: read(props.height),
                        aspect: read(props.aspect),
                    }),
                    previous: previous?.context,
                });
                held = {
                    context: {
                        model: model as ChartModel,
                        engine,
                        data: store,
                    },
                    modelKey,
                    engineKey,
                    document: input,
                    documentJson,
                };
                return held.context;
            });
        });
        this.current = current;
        this.chart = current as unknown as Signal<ChartContextValue<T>>;
        this.chartFormat = computed(
            () => props.format() as ChartFormat | undefined,
        );
        // the app's own names, for the parts that label a column with them (the data table): the
        // rows' fields, and the axis ids the document gave (not the ones the model made up)
        this.names = computed(() =>
            chartDataTable.names(
                props.model()
                    ? undefined
                    : (source()?.document ?? props.document()),
                source(),
            ),
        );

        // one subscription per root: a counter per kind of change, which the parts' reads follow
        const ticks = Object.fromEntries(
            CHANGES.map((change) => [change, signal(0)]),
        ) as unknown as { [K in ChartChange]: WritableSignal<number> };
        this.ticks = ticks;
        const bump = (change: ChartChange) => {
            ticks[change].update((count) => count + 1);
            this.renderSoon();
        };
        effect((onCleanup) => {
            const { model, engine, data: store } = current();
            untracked(() => {
                const stopEngine = engine.subscribe(bump);
                const stopModel = model.subscribe(() => bump("model"));
                const stopData = store.subscribe(() => bump("data"));
                onCleanup(() => {
                    stopEngine();
                    stopModel();
                    stopData();
                });
            });
        });

        // the insets and the direction of the engine made, then their changes
        let laid: { engine: ChartEngine; key: string } | null = null;
        effect(() => {
            const { engine } = current();
            const key = `${insets()}|${props.dir() ?? "ltr"}`;
            if (laid?.engine === engine && laid.key === key) return;
            const made = laid?.engine !== engine;
            laid = { engine, key };
            if (made) return;
            untracked(() =>
                engine.adapter.setLayout({
                    insets: insetsOf(insets()),
                    direction: props.dir() ?? "ltr",
                }),
            );
        });

        // rows with other values of the same series: the store and the axes take them
        effect(() => {
            const from = source();
            const { model } = current();
            if (from) untracked(() => chartSource.commit(from, model));
        });

        const issues = computed(() => source()?.issues ?? NO_ISSUES);
        let reported = NO_ISSUES;
        effect(() => {
            const next = issues();
            if (next === reported) return;
            const changed = next.length > 0 || reported.length > 0;
            reported = next;
            if (changed) untracked(() => this.issues.emit(next));
        });

        // the controlled values (semi-controlled: a gesture commits first, the app's next value
        // wins); `ngOnInit` applies the ones the root starts with, before any output is bound
        const controlled = this.controlled;
        for (const [name, value] of Object.entries(controlled)) {
            effect(() => {
                const { model } = current();
                const next = value();
                untracked(() => chartRoot.apply(model, { [name]: next }));
            });
        }

        // the change outputs on every commit
        effect((onCleanup) => {
            const { model } = current();
            untracked(() =>
                onCleanup(
                    model.subscribe((event) => {
                        const typed = event as unknown as CommandEvent<T>;
                        this.commit.emit(typed);
                        const changes = chartRoot.changes(event, model);
                        if (changes.viewport) {
                            this.viewportChange.emit(changes.viewport);
                            this.viewportChangeDetails.emit({
                                value: changes.viewport,
                                event: typed,
                            });
                        }
                        if (changes.hiddenSeries) {
                            this.hiddenSeriesChange.emit(changes.hiddenSeries);
                            this.hiddenSeriesChangeDetails.emit({
                                value: changes.hiddenSeries,
                                event: typed,
                            });
                        }
                        if (changes.selection) {
                            const selection =
                                changes.selection as readonly PointRef<T>[];
                            this.selectionChange.emit(selection);
                            this.selectionChangeDetails.emit({
                                value: selection,
                                event: typed,
                            });
                        }
                        if (changes.brush !== undefined) {
                            const brush = changes.brush as Brush<T> | null;
                            this.brushChange.emit(brush);
                            this.brushChangeDetails.emit({
                                value: brush,
                                event: typed,
                            });
                        }
                        if (changes.focusedPoint !== undefined) {
                            const point =
                                changes.focusedPoint as PointRef<T> | null;
                            this.focusedPointChange.emit(point);
                            this.focusedPointChangeDetails.emit({
                                value: point,
                                event: typed,
                            });
                        }
                        if (changes.focus) {
                            this.focusChange.emit({
                                value: changes.focus as ChartFocus<T>,
                                event: typed,
                            });
                        }
                    }),
                ),
            );
        });

        // the chart ref, while the root is there
        let detach = () => {};
        effect(() => {
            const ref = props.chartRef();
            const chart = current();
            untracked(() => {
                detach();
                detach = attachChartRef(
                    ref as Parameters<typeof attachChartRef>[0],
                    chart,
                );
            });
        });
        onDestroy(() => detach());
        const zoomed = modelValue(
            this,
            (state) => Object.keys(state.viewport).length > 0,
        );
        const gesture = chartGesture(this);
        this.state = computed((): ChartRootState => {
            const { panning, brushing, zooming } = gesture();
            return {
                zoomed: zoomed(),
                panning,
                brushing,
                zooming,
                invalid: issues().length > 0,
            };
        });
        bindAttributes(element, () => {
            const state = this.state();
            return {
                ...dataAttributes({
                    "charts-part": "root",
                    zoomed: state.zoomed,
                    panning: state.panning,
                    brushing: state.brushing,
                    zooming: state.zooming,
                    invalid: state.invalid,
                }),
                ...attributeValues({ dir: props.dir() }),
            };
        });
        bindStructuralStyle(element, () => {
            const aspect = props.aspect();
            const width = props.width();
            const height = props.height();
            return {
                position: "relative",
                aspectRatio:
                    aspect !== undefined && aspect > 0
                        ? String(aspect)
                        : undefined,
                width: width === undefined ? undefined : px(width),
                height: height === undefined ? undefined : px(height),
            };
        });
    }

    /** the controlled inputs, by the name `chartRoot.apply` takes */
    private get controlled() {
        return {
            viewport: this.viewport,
            hiddenSeries: this.hiddenSeries,
            selection: this.selection,
            brush: this.brush,
            focusedPoint: this.focusedPoint,
        } as const;
    }

    /**
     * The controlled values the root starts with, applied before its first render: the values
     * the app starts with are its own, so applying them emits no change output and no `commit`.
     */
    ngOnInit(): void {
        const controlled = this.controlled;
        chartRoot.apply(this.current().model, {
            viewport: controlled.viewport(),
            hiddenSeries: controlled.hiddenSeries(),
            selection: controlled.selection() as
                | readonly PointRef[]
                | undefined,
            brush: controlled.brush() as Brush | null | undefined,
            focusedPoint: controlled.focusedPoint() as
                | PointRef
                | null
                | undefined,
        });
    }

    /**
     * Renders a change of the chart before the next task (a microtask), as Vue flushes its own:
     * zoneless Angular would render it in a later task, so a key that moved the focus would still
     * show the old view to whatever reads the page right after it (an assistive technology, a
     * test). One render per root and task; none once the application is destroyed. An error of
     * that render goes to the app's `ErrorHandler` (Flow's `renderSoon`).
     */
    private renderSoon(): void {
        if (this.renderQueued) return;
        this.renderQueued = true;
        queueMicrotask(() => {
            this.renderQueued = false;
            if (this.application.destroyed) return;
            try {
                this.application.tick();
            } catch (error) {
                this.errorHandler.handleError(error);
            }
        });
    }
}
