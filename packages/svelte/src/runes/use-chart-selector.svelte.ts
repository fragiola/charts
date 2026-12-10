import type { ChartState, ChartTypes } from "@fragiola/charts";
import { untrack } from "svelte";
import { type ChartContextValue, findChartInternal } from "../utils/context.js";
import type { ChartValue, MaybeGetter } from "./internal.svelte.js";
import { read } from "./internal.svelte.js";
import type { ChartRef } from "./use-chart-ref.svelte.js";

export interface ChartSelectorOptions<V, T extends ChartTypes = ChartTypes> {
    /**
     * the chart to read, from outside its `Chart.Root`: the chart ref of `useChartRef` (or what it
     * holds; a getter follows another one). Default: the enclosing `Chart.Root`'s
     */
    readonly chart?: MaybeGetter<ChartRef<T> | ChartContextValue<T> | null>;
    /** whether two selected values are the same (default `Object.is`): the last one is kept */
    readonly equal?: (a: V, b: V) => boolean;
}

/**
 * A value selected from the model's state (`viewport`, `selection`, `series`, ...), as
 * `current`, which changes only when the selected value does. For a value built on each call
 * (an array, an object), give an `equal`.
 *
 * ```ts
 * const zoomed = (state: ChartState) => Object.keys(state.viewport).length > 0;
 * const isZoomed = useChartSelector(zoomed); // isZoomed.current
 * ```
 *
 * Outside `Chart.Root`, give the chart: `useChartSelector(zoomed, { chart })` with the chart ref
 * of `useChartRef`; the value is `undefined` until that chart is mounted.
 */
export function useChartSelector<V, T extends ChartTypes = ChartTypes>(
    select: (state: ChartState<T>) => V,
): ChartValue<V>;
export function useChartSelector<V, T extends ChartTypes = ChartTypes>(
    select: (state: ChartState<T>) => V,
    options: ChartSelectorOptions<V, T> & {
        chart: MaybeGetter<ChartRef<T> | ChartContextValue<T> | null>;
    },
): ChartValue<V | undefined>;
export function useChartSelector<V, T extends ChartTypes = ChartTypes>(
    select: (state: ChartState<T>) => V,
    options: ChartSelectorOptions<V, T>,
): ChartValue<V>;
export function useChartSelector<V, T extends ChartTypes = ChartTypes>(
    select: (state: ChartState<T>) => V,
    options: ChartSelectorOptions<V, T> = {},
): ChartValue<V | undefined> {
    const inside = findChartInternal();
    const outside = "chart" in options;
    if (!outside && !inside) {
        throw new Error(
            "useChartSelector must be inside <Chart.Root> or get `chart`",
        );
    }
    const model = $derived.by(() => {
        if (!outside) return inside?.chart.model;
        const given = read(options.chart) as
            | ChartRef
            | ChartContextValue
            | null
            | undefined;
        if (!given) return undefined;
        return "model" in given ? given.model : given.current?.model;
    });
    // outside a root, its own subscription to the model it reads (client only: an effect)
    const commits = $state({ count: 0 });
    if (outside) {
        $effect(() => {
            const current = model;
            untrack(() => {
                commits.count += 1;
            });
            // untracked: a command may run inside an app's effect
            return current?.subscribe(() =>
                untrack(() => {
                    commits.count += 1;
                }),
            );
        });
    }
    const equal = (options.equal ?? Object.is) as (
        a: V | undefined,
        b: V | undefined,
    ) => boolean;
    let last: { value: V | undefined } | undefined;
    const value = $derived.by(() => {
        // read to be run again on the model's next commit
        const seen = outside ? commits.count : inside?.ticks.model;
        void seen;
        const current = model;
        const next = current
            ? select(current.get("chart-state") as ChartState<T>)
            : undefined;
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
