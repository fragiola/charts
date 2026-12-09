// The adapter's wiring: the chart context, the series context, and fine-grained subscriptions.
// A part subscribes to the slice it shows (`useEngineValue`, `useModelValue`): the selector's
// result is compared with `Object.is`, so a hover moves re-render only the parts that read the
// hover, and a zoom only the parts that read the view.
import type {
    ChartData,
    ChartEngine,
    ChartModel,
    ChartState,
    ChartTypes,
    EngineChange,
    SeriesView,
} from "@fragiola/charts";
import * as React from "react";

/** What every part of a chart reaches: the model, the engine, the data. */
export interface ChartContextValue<T extends ChartTypes = ChartTypes> {
    readonly model: ChartModel<T>;
    readonly engine: ChartEngine<T>;
    readonly data: ChartData<T>;
}

export const ChartContext = React.createContext<ChartContextValue | null>(null);

/** The series a part inside `Chart.Series` draws. */
export const SeriesContext = React.createContext<SeriesView | null>(null);

/** @internal A column of a data table: what the table needs of its series' descriptor. */
export interface DataTableColumn {
    readonly seriesId: string;
    /** the series' place among the chart's series, from 1; undefined beside a chart */
    readonly seriesIndex: number | undefined;
    /** a bar: joined on its points' indexes (its categories) */
    readonly byIndex: boolean;
    /** a horizontal bar's values are its `x` */
    readonly values: "x" | "y";
    /** the axes its join values and its values are on, when the chart is known */
    readonly alongAxisId: string | undefined;
    readonly valueAxisId: string | undefined;
}

/** @internal What the parts of a data table read. */
export interface DataTableContextValue {
    readonly sort: {
        readonly seriesId?: string;
        readonly direction: "ascending" | "descending";
    };
    readonly setSort: (sort: DataTableContextValue["sort"]) => void;
    readonly columns: readonly DataTableColumn[];
}

/**
 * @internal The app's own names for a data table's x column: the field each series of a chart
 * made from rows is placed along (its `x`; a horizontal bar's `y`), by series id; and the axis
 * ids the chart's document named (an axis it gave no `id` has one the model made up, which is
 * no name of the app's). Null for a chart from a model: its ids are taken as the app's.
 */
export interface ColumnNames {
    readonly fields: ReadonlyMap<string, string> | null;
    readonly axes: ReadonlySet<string>;
}

export const ColumnNamesContext = React.createContext<ColumnNames | null>(null);

/** The data table a header or a sort button is in. */
export const DataTableContext =
    React.createContext<DataTableContextValue | null>(null);

/** The series a `Chart.DataTableHeader` heads: `undefined` for the x column. */
export const DataTableHeaderContext = React.createContext<{
    readonly seriesId: string | undefined;
} | null>(null);

/** The chart context; throws outside `Chart.Root` (a wiring mistake, not bad input). */
export function useChartContext<
    T extends ChartTypes = ChartTypes,
>(): ChartContextValue<T> {
    const context = React.useContext(ChartContext);
    if (!context) {
        throw new Error("A chart part must be inside <Chart.Root>");
    }
    // the registry is the app's word for its own ids: nothing differs at run time
    return context as unknown as ChartContextValue<T>;
}

/** The series of the enclosing `Chart.Series` call, or the one given. */
export function useSeriesView(series?: SeriesView): SeriesView {
    const context = React.useContext(SeriesContext);
    const view = series ?? context;
    if (!view) {
        throw new Error(
            "A series part must be inside <Chart.Series> or get `series`",
        );
    }
    return view;
}

/**
 * A series as drawn now, by id: the enclosing `Chart.Series` call's when it is that series (no
 * subscription is read), else the view's; undefined for a hidden or unknown series. What gives a
 * bar, a point, a marker or a tooltip its `data-series-index`.
 */
export function useSeriesOf(
    seriesId: string | undefined,
): SeriesView | undefined {
    const context = React.useContext(SeriesContext);
    return useEngineValue(["view"], (engine) =>
        context && context.seriesId === seriesId
            ? context
            : seriesId === undefined
              ? undefined
              : engine
                    .get("view")
                    .series.find((entry) => entry.seriesId === seriesId),
    );
}

/** `getSnapshot` for `useSyncExternalStore`: the last value while `equal` holds. */
export function useCachedRead<T>(
    read: () => T,
    equal: (a: T, b: T) => boolean,
): () => T {
    const readRef = React.useRef(read);
    readRef.current = read;
    const cache = React.useRef<{ value: T } | null>(null);
    return React.useCallback(() => {
        const next = readRef.current();
        if (cache.current && equal(cache.current.value, next))
            return cache.current.value;
        cache.current = { value: next };
        return next;
    }, [equal]);
}

/** A value read from the engine, re-read on the given changes only (kept while `equal`). */
export function useEngineValue<T>(
    changes: readonly EngineChange[],
    read: (engine: ChartEngine) => T,
    equal: (a: T, b: T) => boolean = Object.is,
): T {
    const { engine } = useChartContext();
    const key = changes.join();
    const subscribe = React.useCallback(
        (notify: () => void) =>
            engine.subscribe((change) => {
                if (key.includes(change)) notify();
            }),
        [engine, key],
    );
    const snapshot = useCachedRead(() => read(engine), equal);
    return React.useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** A value read from the model's state, re-read on every commit (kept while `equal`). */
export function useModelValue<T>(
    read: (state: ChartState) => T,
    equal: (a: T, b: T) => boolean = Object.is,
): T {
    const { model } = useChartContext();
    const subscribe = React.useCallback(
        (notify: () => void) => model.subscribe(notify),
        [model],
    );
    const snapshot = useCachedRead(() => read(model.get("chart-state")), equal);
    return React.useSyncExternalStore(subscribe, snapshot, snapshot);
}
