import type { ChartState, ChartTypes } from "@fragiola/charts";
import * as React from "react";
import {
    ChartContext,
    type ChartContextValue,
    useCachedRead,
} from "./internal.ts";
import type { ChartRef } from "./use-chart-ref.ts";

export interface ChartSelectorOptions<V, T extends ChartTypes = ChartTypes> {
    /**
     * the chart to read, from outside its `Chart.Root`: the handle of `useChartRef` (or what it
     * holds). Default: the enclosing `Chart.Root`'s
     */
    readonly chart?: ChartRef<T> | ChartContextValue<T> | null;
    /** whether two selected values are the same (default `Object.is`): the last one is kept */
    readonly equal?: (a: V, b: V) => boolean;
}

const noSubscription = () => () => {};

/**
 * A value selected from the model's state (`viewport`, `selection`, `series`, ...): the component
 * re-renders only when the selected value changes. Pass a stable `select` (a module-level
 * function) and, for a value built on each call (an array, an object), an `equal`.
 *
 * ```tsx
 * const zoomed = (state: ChartState) => Object.keys(state.viewport).length > 0;
 * const isZoomed = useChartSelector(zoomed);
 * ```
 *
 * Outside `Chart.Root`, give the chart: `useChartSelector(zoomed, { chart })` with the handle
 * of `useChartRef`; the value is `undefined` until that chart is mounted.
 */
export function useChartSelector<V, T extends ChartTypes = ChartTypes>(
    select: (state: ChartState<T>) => V,
): V;
export function useChartSelector<V, T extends ChartTypes = ChartTypes>(
    select: (state: ChartState<T>) => V,
    options: ChartSelectorOptions<V, T> & {
        chart: ChartRef<T> | ChartContextValue<T> | null;
    },
): V | undefined;
export function useChartSelector<V, T extends ChartTypes = ChartTypes>(
    select: (state: ChartState<T>) => V,
    options: ChartSelectorOptions<V, T>,
): V;
export function useChartSelector<V, T extends ChartTypes = ChartTypes>(
    select: (state: ChartState<T>) => V,
    options: ChartSelectorOptions<V, T> = {},
): V | undefined {
    const inside = React.useContext(ChartContext);
    const given = options.chart;
    const outside = "chart" in options;
    const context = (
        outside ? (given && "current" in given ? given.current : given) : inside
    ) as ChartContextValue<T> | null | undefined;
    if (!outside && !context) {
        throw new Error(
            "useChartSelector must be inside <Chart.Root> or get `chart`",
        );
    }
    const model = context?.model;
    const subscribe = React.useMemo(
        () =>
            model
                ? (notify: () => void) => model.subscribe(notify)
                : noSubscription,
        [model],
    );
    const equal = options.equal ?? Object.is;
    const snapshot = useCachedRead<V | undefined>(
        () => (model ? select(model.get("chart-state")) : undefined),
        equal as (a: V | undefined, b: V | undefined) => boolean,
    );
    return React.useSyncExternalStore(subscribe, snapshot, snapshot);
}
