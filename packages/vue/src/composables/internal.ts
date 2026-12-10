// The adapter's wiring: the chart's injection, the series injection, and fine-grained reads. The
// root subscribes once to its engine, its model and its data store, and bumps one counter per kind
// of change; a part reads the slice it shows through a computed of the counters it needs
// (`engineValue`, `modelValue`), the last value kept while equal, so a hover moving re-renders only
// the parts that read the hover, and a zoom only the parts that read the view (packages/react's
// `useEngineValue` and `useModelValue`). The core's objects are frozen data, never made reactive:
// only the counters and the chart itself (another object when the root replaces it) are refs.
import type {
    ChartData,
    ChartEngine,
    ChartModel,
    ChartState,
    ChartTableColumn,
    ChartTableNames,
    ChartTableSort,
    ChartTypes,
    EngineChange,
    SeriesView,
} from "@fragiola/charts";
import {
    type ComputedRef,
    computed,
    type InjectionKey,
    inject,
    type MaybeRefOrGetter,
    type ShallowRef,
    toValue,
} from "vue";
import type { ChartFormat } from "./use-chart-format.ts";

/** What every part of a chart reaches: the model, the engine, the data. */
export interface ChartContextValue<T extends ChartTypes = ChartTypes> {
    readonly model: ChartModel<T>;
    readonly engine: ChartEngine<T>;
    readonly data: ChartData<T>;
}

/** @internal What changes: the engine's kinds of change, a model commit, a data change. */
export type ChartChange = EngineChange | "model" | "data";

/** @internal What a `Chart.Root` gives every part below it. */
export interface ChartInternal {
    /** the chart now: another object when the root makes another model or engine */
    readonly current: Readonly<ShallowRef<ChartContextValue>> & {
        readonly value: ChartContextValue;
    };
    /** a counter per kind of change, bumped by the root's one subscription */
    readonly ticks: {
        readonly [K in ChartChange]: Readonly<ShallowRef<number>>;
    };
    /** the root's `format` */
    readonly format: () => ChartFormat | undefined;
    /**
     * the app's own names, for the parts that label a column with them (the data table): the
     * rows' fields and the axis ids the document gave (`chartDataTable.names`)
     */
    readonly names: () => ChartTableNames | null;
    /** the root's element and the painters mounted in it, for `useChartExport` (`/export`) */
    readonly exports: ChartExportRegistry;
}

/** @internal A canvas of the chart and the painter that draws it (`ExportPainter` of `/export`). */
export interface MountedPainter {
    readonly canvas: Element;
    readonly painter: { snapshot(): Promise<ImageBitmap> };
}

/** @internal A root's element and the painters mounted in it now, one list per root. */
export interface ChartExportRegistry {
    readonly element: { current: Element | null };
    readonly painters: Set<MountedPainter>;
}

export const ChartKey: InjectionKey<ChartInternal> = Symbol("Chart");

/** The series a part inside `Chart.Series` draws. */
export const SeriesKey: InjectionKey<Readonly<ShallowRef<SeriesView>>> =
    Symbol("ChartSeries");

/** The id of the clip path of the enclosing `Chart.Plot` or `Chart.Layer`. */
export const PlotClipKey: InjectionKey<string> = Symbol("ChartPlotClip");

/** @internal What the parts of a data table read: its sort and columns now, and its sort's setter. */
export interface DataTableInternal {
    readonly sort: () => ChartTableSort;
    readonly setSort: (sort: ChartTableSort) => void;
    readonly columns: () => readonly ChartTableColumn[];
}

/** The data table a header or a sort button is in. */
export const DataTableKey: InjectionKey<DataTableInternal> =
    Symbol("ChartDataTable");

/**
 * The column a `Chart.DataTableHeader` heads: its series (`undefined` for the x column) and its
 * field (`undefined` for the series' values).
 */
export const DataTableHeaderKey: InjectionKey<
    () => {
        readonly seriesId: string | undefined;
        readonly field: string | undefined;
    }
> = Symbol("ChartDataTableHeader");

/** The chart's injection; throws outside `Chart.Root` (a wiring mistake, not bad input). */
export function useChartInternal(): ChartInternal {
    const internal = inject(ChartKey, null);
    if (!internal) {
        throw new Error("A chart part must be inside <Chart.Root>");
    }
    return internal;
}

/** @internal `read` of the chart as a computed, re-read on `changes` and kept while `equal`. */
export function chartValue<V>(
    internal: ChartInternal,
    changes: readonly ChartChange[],
    read: (chart: ChartContextValue) => V,
    equal: (a: V, b: V) => boolean,
): ComputedRef<V> {
    let has = false;
    return computed((previous?: V) => {
        for (const change of changes) internal.ticks[change].value;
        const next = read(internal.current.value);
        if (has && equal(previous as V, next)) return previous as V;
        has = true;
        return next;
    });
}

/** @internal A value read from the engine, re-read on the given changes only (kept while `equal`). */
export function engineValue<V>(
    internal: ChartInternal,
    changes: readonly EngineChange[],
    read: (engine: ChartEngine) => V,
    equal: (a: V, b: V) => boolean = Object.is,
): ComputedRef<V> {
    return chartValue(internal, changes, (chart) => read(chart.engine), equal);
}

/** @internal A value read from the model's state, re-read on every commit (kept while `equal`). */
export function modelValue<V>(
    internal: ChartInternal,
    read: (state: ChartState) => V,
    equal: (a: V, b: V) => boolean = Object.is,
): ComputedRef<V> {
    return chartValue(
        internal,
        ["model"],
        (chart) => read(chart.model.get("chart-state")),
        equal,
    );
}

/** @internal `engineValue` of the enclosing chart. */
export function useEngineValue<V>(
    changes: readonly EngineChange[],
    read: (engine: ChartEngine) => V,
    equal?: (a: V, b: V) => boolean,
): ComputedRef<V> {
    return engineValue(useChartInternal(), changes, read, equal);
}

/** @internal `modelValue` of the enclosing chart. */
export function useModelValue<V>(
    read: (state: ChartState) => V,
    equal?: (a: V, b: V) => boolean,
): ComputedRef<V> {
    return modelValue(useChartInternal(), read, equal);
}

/** @internal The series of the enclosing `Chart.Series` call, or the one given. */
export function useSeriesView(
    series: MaybeRefOrGetter<SeriesView | undefined>,
): ComputedRef<SeriesView> {
    const injected = inject(SeriesKey, null);
    return computed(() => {
        const view = toValue(series) ?? injected?.value;
        if (!view) {
            throw new Error(
                "A series part must be inside <Chart.Series> or get `series`",
            );
        }
        return view;
    });
}

/**
 * @internal A series as drawn now, by id: the enclosing `Chart.Series` call's when it is that
 * series, else the view's; undefined for a hidden or unknown series. What gives a bar, a point, a
 * marker or a tooltip its `data-series-index`.
 */
export function useSeriesOf(
    seriesId: MaybeRefOrGetter<string | undefined>,
): ComputedRef<SeriesView | undefined> {
    const injected = inject(SeriesKey, null);
    return useEngineValue(["view"], (engine) => {
        const id = toValue(seriesId);
        const own = injected?.value;
        if (own && own.seriesId === id) return own;
        return id === undefined
            ? undefined
            : engine.get("view").series.find((entry) => entry.seriesId === id);
    });
}
