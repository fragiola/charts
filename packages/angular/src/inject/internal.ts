// The adapter's wiring: the chart's injection token, the series' and the plot clip's, and
// fine-grained reads. The root subscribes once to its engine, its model and its data store, and
// bumps one signal per kind of change; a part reads the slice it shows in a computed of the
// signals it needs (`engineValue`, `modelValue`), its last value kept while equal, so a hover
// moving renders only the parts that read the hover, and a zoom only the parts that read the view
// (packages/vue's composables/internal.ts, packages/react's `useEngineValue`). The core's objects
// are frozen data: only the counters and the chart itself are signals.
import {
    type CreateComputedOptions,
    computed,
    InjectionToken,
    inject,
    type Signal,
} from "@angular/core";
import type {
    ChartData,
    ChartEngine,
    ChartModel,
    ChartState,
    ChartTableNames,
    ChartTypes,
    EngineChange,
    SeriesView,
} from "@fragiola/charts";
import type { ChartFormat } from "./inject-chart-format.ts";

/** What every part of a chart reaches: the model, the engine, the data. */
export interface ChartContextValue<T extends ChartTypes = ChartTypes> {
    readonly model: ChartModel<T>;
    readonly engine: ChartEngine<T>;
    readonly data: ChartData<T>;
}

/** @internal What changes: the engine's kinds of change, a model commit, a data change. */
export type ChartChange = EngineChange | "model" | "data";

/** @internal What a `[chartRoot]` gives every part inside it. */
export interface ChartInternal {
    /** the chart now: another object when the root makes another model or engine */
    readonly current: Signal<ChartContextValue>;
    /** a counter per kind of change, bumped by the root's one subscription */
    readonly ticks: { readonly [K in ChartChange]: Signal<number> };
    /** the root's `format` */
    readonly chartFormat: Signal<ChartFormat | undefined>;
    /**
     * the app's own names, for the parts that label a column with them (the data table): the
     * rows' fields and the axis ids the document gave (`chartDataTable.names`)
     */
    readonly names: Signal<ChartTableNames | null>;
    /** the root's element and the painters mounted in it, for `injectChartExport` (`/export`) */
    readonly exports: ChartExportRegistry;
}

/** A canvas of the chart and the painter that draws it (`ExportPainter` of `/export`); not an app's API. */
export interface MountedPainter {
    readonly canvas: Element;
    readonly painter: { snapshot(): Promise<ImageBitmap> };
}

/** A root's element and the painters mounted in it now, one list per root; not an app's API. */
export interface ChartExportRegistry {
    readonly element: { readonly current: Element | null };
    readonly painters: Set<MountedPainter>;
}

/** @internal The chart of the enclosing `[chartRoot]`. */
export const CHART_INTERNAL = new InjectionToken<ChartInternal>("ChartRoot");

/** @internal The series a part inside `[chartSeries]` draws (one per series' `g`). */
export const CHART_SERIES = new InjectionToken<Signal<SeriesView>>(
    "ChartSeries",
);

/** @internal The id of the clip path of the enclosing `[chartPlot]` or `[chartLayer]`. */
export const CHART_PLOT_CLIP = new InjectionToken<string>("ChartPlotClip");

/** @internal The chart's injection; throws outside `[chartRoot]` (a wiring mistake, not bad input). */
export function injectChartInternal(): ChartInternal {
    const internal = inject(CHART_INTERNAL, { optional: true });
    if (!internal) {
        throw new Error("A chart part must be inside [chartRoot]");
    }
    return internal;
}

/** @internal `read` of the chart as a computed, read again on `changes` and kept while `equal`. */
export function chartValue<V>(
    internal: ChartInternal,
    changes: readonly ChartChange[],
    read: (chart: ChartContextValue) => V,
    equal: (a: V, b: V) => boolean = Object.is,
): Signal<V> {
    return computed(
        () => {
            for (const change of changes) internal.ticks[change]();
            return read(internal.current());
        },
        { equal } satisfies CreateComputedOptions<V>,
    );
}

/** @internal A value read from the engine, read again on the given changes only (kept while `equal`). */
export function engineValue<V>(
    internal: ChartInternal,
    changes: readonly EngineChange[],
    read: (engine: ChartEngine) => V,
    equal?: (a: V, b: V) => boolean,
): Signal<V> {
    return chartValue(internal, changes, (chart) => read(chart.engine), equal);
}

/** @internal A value read from the model's state, read again on every commit (kept while `equal`). */
export function modelValue<V>(
    internal: ChartInternal,
    read: (state: ChartState) => V,
    equal?: (a: V, b: V) => boolean,
): Signal<V> {
    return chartValue(
        internal,
        ["model"],
        (chart) => read(chart.model.get("chart-state")),
        equal,
    );
}

/** @internal The series of the enclosing `[chartSeries]` item, or the one `given` reads. */
export function seriesView(
    given: () => SeriesView | undefined,
    part: string,
): Signal<SeriesView> {
    const injected = inject(CHART_SERIES, { optional: true, skipSelf: true });
    return computed(() => {
        const view = given() ?? injected?.();
        if (!view) {
            throw new Error(
                `[${part}] must be inside [chartSeries] or get \`series\``,
            );
        }
        return view;
    });
}

/**
 * @internal A series as drawn now, by id: the enclosing `[chartSeries]` item's when it is that
 * series, else the view's; undefined for a hidden or unknown series. What gives a bar, a point, a
 * marker or a tooltip its `data-series-index`.
 */
export function seriesOf(
    internal: ChartInternal,
    seriesId: () => string | undefined,
): Signal<SeriesView | undefined> {
    const injected = inject(CHART_SERIES, { optional: true, skipSelf: true });
    return engineValue(internal, ["view"], (engine) => {
        const id = seriesId();
        const own = injected?.();
        if (own && own.seriesId === id) return own;
        return id === undefined
            ? undefined
            : engine.get("view").series.find((entry) => entry.seriesId === id);
    });
}

/** @internal Whether two points are the same point (`{ seriesId, index }`). */
export function samePoint(
    a: { readonly seriesId: string; readonly index: number } | null | undefined,
    b: { readonly seriesId: string; readonly index: number } | null | undefined,
): boolean {
    return (
        a !== null &&
        a !== undefined &&
        a.seriesId === b?.seriesId &&
        a.index === b.index
    );
}
