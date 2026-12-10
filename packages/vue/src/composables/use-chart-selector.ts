import type { ChartState, ChartTypes } from "@fragiola/charts";
import {
    type ComputedRef,
    computed,
    inject,
    onScopeDispose,
    shallowRef,
    watch,
} from "vue";
import { onClient } from "../utils/render.ts";
import { type ChartContextValue, ChartKey } from "./internal.ts";
import type { ChartRef } from "./use-chart-ref.ts";

export interface ChartSelectorOptions<V, T extends ChartTypes = ChartTypes> {
    /**
     * the chart to read, from outside its `Chart.Root`: the chart ref of `useChartRef` (or what it
     * holds). Default: the enclosing `Chart.Root`'s
     */
    readonly chart?: ChartRef<T> | ChartContextValue<T> | null;
    /** whether two selected values are the same (default `Object.is`): the last one is kept */
    readonly equal?: (a: V, b: V) => boolean;
}

/**
 * A value selected from the model's state (`viewport`, `selection`, `series`, ...), as a computed
 * that changes only when the selected value does. For a value built on each call (an array, an
 * object), give an `equal`.
 *
 * ```ts
 * const zoomed = (state: ChartState) => Object.keys(state.viewport).length > 0;
 * const isZoomed = useChartSelector(zoomed);
 * ```
 *
 * Outside `Chart.Root`, give the chart: `useChartSelector(zoomed, { chart })` with the chart ref
 * of `useChartRef`; the value is `undefined` until that chart is mounted.
 */
export function useChartSelector<V, T extends ChartTypes = ChartTypes>(
    select: (state: ChartState<T>) => V,
): ComputedRef<V>;
export function useChartSelector<V, T extends ChartTypes = ChartTypes>(
    select: (state: ChartState<T>) => V,
    options: ChartSelectorOptions<V, T> & {
        chart: ChartRef<T> | ChartContextValue<T> | null;
    },
): ComputedRef<V | undefined>;
export function useChartSelector<V, T extends ChartTypes = ChartTypes>(
    select: (state: ChartState<T>) => V,
    options: ChartSelectorOptions<V, T>,
): ComputedRef<V>;
export function useChartSelector<V, T extends ChartTypes = ChartTypes>(
    select: (state: ChartState<T>) => V,
    options: ChartSelectorOptions<V, T> = {},
): ComputedRef<V | undefined> {
    const inside = inject(ChartKey, null);
    const outside = "chart" in options;
    if (!outside && !inside) {
        throw new Error(
            "useChartSelector must be inside <Chart.Root> or get `chart`",
        );
    }
    const given = options.chart as ChartRef | ChartContextValue | null;
    const model = computed(() => {
        if (!outside) return inside?.current.value.model;
        if (!given) return undefined;
        return "model" in given ? given.model : given.value?.model;
    });
    // outside a root, its own subscription to the model it reads
    const tick = shallowRef(0);
    if (outside) {
        onClient(() => {
            const stop = watch(
                model,
                (current, _, onCleanup) => {
                    tick.value++;
                    if (current)
                        onCleanup(current.subscribe(() => tick.value++));
                },
                { immediate: true },
            );
            onScopeDispose(stop);
        });
    }
    const equal = (options.equal ?? Object.is) as (
        a: V | undefined,
        b: V | undefined,
    ) => boolean;
    let has = false;
    return computed<V | undefined>((previous) => {
        if (outside) tick.value;
        else inside?.ticks.model.value;
        const current = model.value;
        const next = current
            ? select(current.get("chart-state") as ChartState<T>)
            : undefined;
        if (has && equal(previous, next)) return previous;
        has = true;
        return next;
    });
}
