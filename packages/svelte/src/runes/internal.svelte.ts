// The reactive helpers only the parts call (packages/react's `useEngineValue` and
// `useModelValue`, Vue's `engineValue` and `modelValue`, in runes). The root subscribes once to
// its engine, its model and its data store and bumps one counter per kind of change; a part reads
// the slice it shows in a `$derived` of the counters it needs, the last value kept while equal,
// so a hover moving updates only the parts that read the hover, and a zoom only the parts that
// read the view.
import type {
    ChartEngine,
    ChartState,
    EngineChange,
    SeriesView,
} from "@fragiola/charts";
import {
    type ChartChange,
    type ChartContextValue,
    type ChartInternal,
    findSeriesContext,
    useChartInternal,
} from "../utils/context.js";

/** A value that follows the chart: read it through `current`. */
export interface ChartValue<V> {
    readonly current: V;
}

/** A value, or a getter of it: what a rune takes to follow a prop (`() => seriesId`). */
export type MaybeGetter<V> = V | (() => V);

/** @internal the value behind a `MaybeGetter` */
export function read<V>(value: MaybeGetter<V>): V {
    return typeof value === "function" ? (value as () => V)() : value;
}

/** @internal `read` of the chart as a `$derived`, read again on `changes` and kept while `equal`. */
export function chartValue<V>(
    internal: ChartInternal,
    changes: readonly ChartChange[],
    read: (chart: ChartContextValue) => V,
    equal: (a: V, b: V) => boolean = Object.is,
): ChartValue<V> {
    let last: { value: V } | undefined;
    const value = $derived.by(() => {
        for (const change of changes) internal.ticks[change];
        const next = read(internal.chart);
        if (last !== undefined && equal(last.value, next)) return last.value;
        last = { value: next };
        return next;
    });
    return {
        get current() {
            return value;
        },
    };
}

/** @internal A value read from the engine, read again on the given changes only. */
export function engineValue<V>(
    internal: ChartInternal,
    changes: readonly EngineChange[],
    read: (engine: ChartEngine) => V,
    equal?: (a: V, b: V) => boolean,
): ChartValue<V> {
    return chartValue(internal, changes, (chart) => read(chart.engine), equal);
}

/** @internal A value read from the model's state, read again on every commit. */
export function modelValue<V>(
    internal: ChartInternal,
    read: (state: ChartState) => V,
    equal?: (a: V, b: V) => boolean,
): ChartValue<V> {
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
): ChartValue<V> {
    return engineValue(useChartInternal(), changes, read, equal);
}

/** @internal `modelValue` of the enclosing chart. */
export function useModelValue<V>(
    read: (state: ChartState) => V,
    equal?: (a: V, b: V) => boolean,
): ChartValue<V> {
    return modelValue(useChartInternal(), read, equal);
}

/** @internal The series of the enclosing `Chart.Series` call, or the one given (a getter). */
export function useSeriesView(
    series: () => SeriesView | undefined,
): ChartValue<SeriesView> {
    const context = findSeriesContext();
    const value = $derived.by(() => {
        const view = series() ?? context?.series;
        if (!view) {
            throw new Error(
                "A series part must be inside <Chart.Series> or get `series`",
            );
        }
        return view;
    });
    return {
        get current() {
            return value;
        },
    };
}

/**
 * @internal A series as drawn now, by id: the enclosing `Chart.Series` call's when it is that
 * series, else the view's; undefined for a hidden or unknown series. What gives a bar, a point, a
 * marker or a tooltip its `data-series-index`.
 */
export function useSeriesOf(
    seriesId: () => string | undefined,
): ChartValue<SeriesView | undefined> {
    const context = findSeriesContext();
    return useEngineValue(["view"], (engine) => {
        const id = seriesId();
        const own = context?.series;
        if (own && own.seriesId === id) return own;
        return id === undefined
            ? undefined
            : engine.get("view").series.find((entry) => entry.seriesId === id);
    });
}
