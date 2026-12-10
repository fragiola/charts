<script module lang="ts">
    import type {
        Annotation,
        AnnounceFormatter,
        AxisSpec,
        Brush,
        Cell,
        ChartData,
        ChartDocument,
        ChartEngineOptions,
        ChartFocus,
        ChartHost,
        ChartLayout,
        ChartModel,
        ChartTypes,
        CommandEvent,
        DataTable,
        Direction,
        Insets,
        NavigationOptions,
        PointRef,
        SeriesSpec,
        Size,
        TouchAction,
        ValidationIssue,
        Viewport,
    } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { ChartRef } from "../runes/use-chart-ref.svelte.js";
    import type { ChartContextValue, ChartFormat } from "../utils/context.js";
    import type { HtmlPartProps } from "../utils/render.js";

    /** The root's state. */
    export interface ChartRootState {
        /** an axis is zoomed or panned away from its full extent */
        readonly zoomed: boolean;
        readonly panning: boolean;
        readonly brushing: boolean;
        readonly zooming: boolean;
        /** the `rows`, `columns` or `table` cannot draw the `series` asked for (`onissues` says why) */
        readonly invalid: boolean;
    }

    /** The root's own props: the chart, its controlled values and its callbacks. */
    export interface ChartRootOwnProps<T extends ChartTypes = ChartTypes> {
        /**
         * The chart's document (`version: 1`), or pass `model`. It is followed: a document that is
         * another object **and** differs in content is loaded as a new chart (a new model, so the
         * zoom, the selection and the rest are the new document's). The same object, or another
         * one with the same content, changes nothing. To change one thing of a chart, run a
         * command.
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
         * new chart. Another array with the same content changes nothing; an array changed in
         * place is not seen: give a new one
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
        /**
         * why the rows cannot draw the series: the chart is then empty (`data-invalid`), never
         * thrown. Called when the issues change, with an empty list when they are gone
         */
        onissues?: ((issues: readonly ValidationIssue[]) => void) | undefined;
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
         * `Chart.LiveRegion` of its own, visually hidden, after its children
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
        /**
         * controlled viewport (`bind:viewport`, or `viewport` with `onviewportchange`): a value
         * brings the model to it; every change is written back to a bound one
         */
        viewport?: Viewport | undefined;
        /** uncontrolled: the zoom a model the root creates starts with */
        defaultViewport?: Viewport | undefined;
        /** every commit's viewport (gesture steps included) */
        onviewportchange?:
            | ((viewport: Viewport, event: CommandEvent<T>) => void)
            | undefined;
        /** controlled hidden series (`bind:hiddenSeries`) */
        hiddenSeries?: readonly T["seriesId"][] | undefined;
        /** uncontrolled: the series hidden when the root creates its model */
        defaultHiddenSeries?: readonly T["seriesId"][] | undefined;
        /** every commit that shows or hides a series */
        onhiddenserieschange?:
            | ((
                  hiddenSeries: readonly T["seriesId"][],
                  event: CommandEvent<T>,
              ) => void)
            | undefined;
        /** controlled selection (`bind:selection`) */
        selection?: readonly PointRef<T>[] | undefined;
        /** uncontrolled: the selection a model the root creates starts with */
        defaultSelection?: readonly PointRef<T>[] | undefined;
        /** every commit's selection */
        onselectionchange?:
            | ((
                  selection: readonly PointRef<T>[],
                  event: CommandEvent<T>,
              ) => void)
            | undefined;
        /** controlled brush (`bind:brush`; `null`: none) */
        brush?: Brush<T> | null | undefined;
        /** uncontrolled: the brush a model the root creates starts with */
        defaultBrush?: Brush<T> | undefined;
        /** every commit's brush (a brush drag's steps included) */
        onbrushchange?:
            | ((brush: Brush<T> | null, event: CommandEvent<T>) => void)
            | undefined;
        /**
         * controlled annotations (`[]`: none): brought by `annotation.*` commands in one batch
         * when they differ from the model's, and the ones a model the root creates starts with
         */
        annotations?: readonly Annotation<T>[] | undefined;
        /** controlled keyboard focus (`bind:focusedPoint`; `null`: none) */
        focusedPoint?: PointRef<T> | null | undefined;
        /** every commit that moves the keyboard's focused point */
        onfocusedpointchange?:
            | ((point: PointRef<T> | null, event: CommandEvent<T>) => void)
            | undefined;
        /** every commit that moves the keyboard's focus, at any level (chart, series, point) */
        onfocuschange?:
            | ((focus: ChartFocus<T>, event: CommandEvent<T>) => void)
            | undefined;
        /** every commit (`CommandEvent`) */
        oncommit?: ((event: CommandEvent<T>) => void) | undefined;
        /** the chart: `Chart.Plot`, `Chart.Tooltip`, `Chart.Legend`, the app's own elements */
        children?: Snippet | undefined;
    }

    export type ChartRootProps<T extends ChartTypes = ChartTypes> =
        ChartRootOwnProps<T> &
            HtmlPartProps<
                ChartRootState,
                HTMLDivElement,
                keyof ChartRootOwnProps | "dir"
            >;

    /**
     * The root's own live region (`announce`) is in the page for assistive technology only: a
     * one-pixel box that clips its text. An app that wants to show the sentences renders its own
     * `Chart.LiveRegion`.
     */
    const HIDDEN_REGION = {
        position: "absolute",
        width: "1px",
        height: "1px",
        overflow: "hidden",
    };

    const NO_ISSUES: readonly ValidationIssue[] = Object.freeze([]);
</script>

<!--
    @component
    `Chart.Root`: a chart. Creates the model and the engine and gives them to every part. A `div`,
    the positioning context of the plot and the tooltip, as wide as its container.

    The chart is the app's `document` (or `model`) with its `data` store, or, in a few lines, the
    app's `rows` and the `series` that read them:

    ```svelte
    <Chart.Root rows={sales} series={[{ kind: "line", x: "month", y: "revenue" }]} aspect={2}>
        <Chart.Plot aria-label="Revenue per month">
            <Chart.Series />
            <Chart.Axis axisId="x" />
            <Chart.Axis axisId="y" />
        </Chart.Plot>
    </Chart.Root>
    ```
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import {
        type ChartRootHeld,
        type ChartRootInput,
        type ChartRootMade,
        chartRoot,
        chartSource,
    } from "@fragiola/charts";
    import { untrack } from "svelte";
    import { chartValue } from "../runes/internal.svelte.js";
    import { attachChartRef } from "../runes/use-chart-ref.svelte.js";
    import { gestureOf } from "../runes/use-chart-gesture.svelte.js";
    import {
        type ChartChange,
        type ChartInternal,
        setChartInternal,
    } from "../utils/context.js";
    import { plain, thawed } from "../utils/plain.svelte.js";
    import {
        dataAttributes,
        elementProps,
        px,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";
    import ChartLiveRegion from "./chart-live-region.svelte";

    let {
        document,
        model: givenModel,
        data,
        rows,
        columns,
        table,
        series,
        axes,
        timeZone,
        extents,
        onissues,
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
        viewport = $bindable(),
        defaultViewport,
        onviewportchange,
        hiddenSeries = $bindable(),
        defaultHiddenSeries,
        onhiddenserieschange,
        selection = $bindable(),
        defaultSelection,
        onselectionchange,
        brush = $bindable(),
        defaultBrush,
        onbrushchange,
        annotations,
        focusedPoint = $bindable(),
        onfocusedpointchange,
        onfocuschange,
        oncommit,
        children,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartRootProps<T> = $props();

    // The model and the engine are held and made again only for a change of what they are made
    // from (`chartRoot.next`). Making them has no effect outside them (an engine subscribes to
    // nothing until something reads it), so a server render leaves nothing behind.
    let last: ChartRootHeld | undefined;
    const held = $derived.by((): ChartRootHeld => {
        // inside, ids are strings: the registry types only what the app passes and gets back
        const input: ChartRootInput = {
            document: plain(document) as ChartDocument | undefined,
            model: givenModel as ChartModel | undefined,
            data: data as ChartData | undefined,
            rows,
            columns,
            table,
            series: plain(series),
            axes: plain(axes),
            timeZone,
            extents,
            layout,
            navigation: plain(navigation),
            insets: plain(insets),
            zoomAxisId,
            brushAxisIds: plain(brushAxisIds),
            dragAction,
            touchAction,
            keymap: keymap as ChartEngineOptions["keymap"],
            // read without being followed: only when a model or an engine is made
            made: () =>
                untrack(() => ({
                    defaults: plain({
                        viewport: defaultViewport,
                        hiddenSeries: defaultHiddenSeries,
                        selection: defaultSelection,
                        brush: defaultBrush,
                        annotations,
                    }) as ChartRootMade["defaults"],
                    host,
                    announceData,
                    direction: dir,
                    initialSize: plain(initialSize),
                    width,
                    height,
                    aspect,
                })),
        };
        last = chartRoot.next(input, last);
        return last;
    });
    const chart = $derived(held.chart as ChartContextValue);

    // one subscription per root: a counter per kind of change, which the parts' reads follow
    class Ticks {
        view = $state(0);
        hover = $state(0);
        gesture = $state(0);
        focus = $state(0);
        announcement = $state(0);
        model = $state(0);
        data = $state(0);
    }
    const ticks = new Ticks();
    // a listener runs inside whatever calls the model (an app's effect running a command): it
    // reads and writes untracked, or that effect would follow the counter it bumps
    const bump = (change: ChartChange) =>
        untrack(() => {
            ticks[change] += 1;
        });
    const internal: ChartInternal = {
        get chart() {
            return chart;
        },
        ticks,
        get format() {
            return format as ChartFormat | undefined;
        },
        get names() {
            return held.names;
        },
        exports: { element: { current: null }, painters: new Set() },
    };
    setChartInternal(internal);

    // on the client only (an effect never runs on a server, which never subscribes to a model
    // other requests may share), before the parts render
    $effect.pre(() => {
        const { model, engine, data: store } = chart;
        return untrack(() => {
            const stopEngine = engine.subscribe(bump);
            const stopModel = model.subscribe(() => bump("model"));
            const stopData = store.subscribe(() => bump("data"));
            return () => {
                stopEngine();
                stopModel();
                stopData();
            };
        });
    });

    // the insets and the direction of the engine made, then their changes (a new engine is
    // made with them)
    let laid: { engine: unknown; insets: Insets; direction: Direction } | null =
        null;
    $effect.pre(() => {
        const { engine } = chart;
        const sides = held.insets;
        const direction = dir ?? "ltr";
        if (
            laid?.engine === engine &&
            laid.insets === sides &&
            laid.direction === direction
        ) {
            return;
        }
        laid = { engine, insets: sides, direction };
        untrack(() => engine.adapter.setLayout({ insets: sides, direction }));
    });

    // rows with other values of the same series: the store and the axes take them, before the
    // controlled values
    $effect.pre(() => {
        const from = held.source;
        const { model } = chart;
        if (from) untrack(() => chartSource.commit(from, model));
    });

    // the rows' issues, when they change
    let reported = NO_ISSUES;
    $effect(() => {
        const next = held.issues;
        if (next === reported) return;
        const changed = next.length > 0 || reported.length > 0;
        reported = next;
        if (changed) untrack(() => onissues?.(next));
    });

    // the controlled values (semi-controlled: a gesture commits first, the app's next value
    // wins), before the parts render and before the change callbacks listen: the values the
    // root mounts with are the app's own, so applying them calls nothing back
    $effect.pre(() => {
        const { model } = chart;
        const value = plain(viewport);
        untrack(() => chartRoot.apply(model as ChartModel, { viewport: value }));
    });
    $effect.pre(() => {
        const { model } = chart;
        const value = plain(hiddenSeries) as readonly string[] | undefined;
        untrack(() => chartRoot.apply(model, { hiddenSeries: value }));
    });
    $effect.pre(() => {
        const { model } = chart;
        const value = plain(selection) as readonly PointRef[] | undefined;
        untrack(() => chartRoot.apply(model, { selection: value }));
    });
    $effect.pre(() => {
        const { model } = chart;
        const value = plain(brush) as Brush | null | undefined;
        untrack(() => chartRoot.apply(model, { brush: value }));
    });
    $effect.pre(() => {
        const { model } = chart;
        const value = plain(annotations) as readonly Annotation[] | undefined;
        untrack(() => chartRoot.apply(model, { annotations: value }));
    });
    $effect.pre(() => {
        const { model } = chart;
        const value = plain(focusedPoint) as PointRef | null | undefined;
        untrack(() => chartRoot.apply(model, { focusedPoint: value }));
    });

    // the chart ref, while mounted
    $effect.pre(() => {
        const given = chartRef as Parameters<typeof attachChartRef>[0];
        const current = chart;
        return untrack(() => attachChartRef(given, current));
    });

    /**
     * A value written back to a `bind:` (a controlled one only): the model's own, or a copy when
     * the app keeps it in a deep `$state` (a proxy of a frozen value breaks on its next write).
     * Told by reading the prop back: an assignment's own value is always the one assigned.
     */
    function written<V>(get: () => V, set: (value: V) => void, value: V): void {
        set(value);
        if (get() !== value) set(thawed(value));
    }

    // the change callbacks on every commit, and the controlled values written back
    $effect(() => {
        const { model } = chart;
        return untrack(() =>
            model.subscribe((event) =>
                untrack(() => {
                    const typed = event as unknown as CommandEvent<T>;
                    oncommit?.(typed);
                    const changes = chartRoot.changes(event, model);
                    if (changes.viewport) {
                        const next = changes.viewport;
                        if (viewport !== undefined) {
                            written(
                                () => viewport,
                                (value) => {
                                    viewport = value;
                                },
                                next,
                            );
                        }
                        onviewportchange?.(next, typed);
                    }
                    if (changes.hiddenSeries) {
                        const next = changes.hiddenSeries as readonly T["seriesId"][];
                        if (hiddenSeries !== undefined) {
                            written(
                                () => hiddenSeries,
                                (value) => {
                                    hiddenSeries = value;
                                },
                                next,
                            );
                        }
                        onhiddenserieschange?.(next, typed);
                    }
                    if (changes.selection) {
                        const next = changes.selection as readonly PointRef<T>[];
                        if (selection !== undefined) {
                            written(
                                () => selection,
                                (value) => {
                                    selection = value;
                                },
                                next,
                            );
                        }
                        onselectionchange?.(next, typed);
                    }
                    if (changes.brush !== undefined) {
                        const next = changes.brush as Brush<T> | null;
                        if (brush !== undefined) {
                            written(
                                () => brush,
                                (value) => {
                                    brush = value;
                                },
                                next,
                            );
                        }
                        onbrushchange?.(next, typed);
                    }
                    if (changes.focusedPoint !== undefined) {
                        const next = changes.focusedPoint as PointRef<T> | null;
                        if (focusedPoint !== undefined) {
                            written(
                                () => focusedPoint,
                                (value) => {
                                    focusedPoint = value;
                                },
                                next,
                            );
                        }
                        onfocusedpointchange?.(next, typed);
                    }
                    if (changes.focus) {
                        onfocuschange?.(changes.focus as ChartFocus<T>, typed);
                    }
                }),
            ),
        );
    });

    const zoomed = chartValue(
        internal,
        ["model"],
        (current) => Object.keys(current.model.get("viewport")).length > 0,
    );
    const gesture = gestureOf(internal);
    const refs = refProps<HTMLDivElement>((element) => {
        ref = element;
        internal.exports.element.current = element;
    });
    const partState = $derived<ChartRootState>({
        zoomed: zoomed.current,
        panning: gesture.current.panning,
        brushing: gesture.current.brushing,
        zooming: gesture.current.zooming,
        invalid: held.issues.length > 0,
    });
    const attrs: RenderedProps<HTMLDivElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                ...dataAttributes({
                    "charts-part": "root",
                    zoomed: partState.zoomed,
                    panning: partState.panning,
                    brushing: partState.brushing,
                    zooming: partState.zooming,
                    invalid: partState.invalid,
                }),
                dir,
                ...refs,
            },
            // its size, when the app gives one as props: structure, like its position
            structural: {
                position: "relative",
                ...(aspect !== undefined && aspect > 0
                    ? { "aspect-ratio": String(aspect) }
                    : {}),
                ...(width !== undefined ? { width: px(width) } : {}),
                ...(height !== undefined ? { height: px(height) } : {}),
            },
        }),
    );
</script>

{#snippet content()}
    {@render children?.()}
    {#if announce}
        <ChartLiveRegion
            format={announce as AnnounceFormatter}
            style={HIDDEN_REGION}
        />
    {/if}
{/snippet}

{#if render}
    {@render render({ props: attrs, state: partState, children: content })}
{:else}
    <div {...attrs}>{@render content()}</div>
{/if}
