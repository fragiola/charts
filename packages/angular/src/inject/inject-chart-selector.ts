import {
    computed,
    effect,
    inject,
    type Signal,
    signal,
    untracked,
} from "@angular/core";
import type { ChartState, ChartTypes } from "@fragiola/charts";
import type { ChartRef } from "./inject-chart-ref.ts";
import { CHART_INTERNAL, type ChartContextValue } from "./internal.ts";

export interface ChartSelectorOptions<V, T extends ChartTypes = ChartTypes> {
    /**
     * the chart to read, from outside its `[chartRoot]`: the chart ref of `injectChartRef` (or what
     * it holds). Default: the enclosing `[chartRoot]`'s
     */
    readonly chart?: ChartRef<T> | ChartContextValue<T> | null;
    /** whether two selected values are the same (default `Object.is`): the last one is kept */
    readonly equal?: (a: V, b: V) => boolean;
}

/**
 * A value selected from the model's state (`viewport`, `selection`, `series`, ...), as a signal
 * that changes only when the selected value does. For a value built on each call (an array, an
 * object), give an `equal`. Call it in an injection context.
 *
 * ```ts
 * const zoomed = (state: ChartState) => Object.keys(state.viewport).length > 0;
 * readonly isZoomed = injectChartSelector(zoomed);
 * ```
 *
 * Outside `[chartRoot]`, give the chart: `injectChartSelector(zoomed, { chart })` with the chart
 * ref of `injectChartRef`; the value is `undefined` until that chart is rendered.
 */
export function injectChartSelector<V, T extends ChartTypes = ChartTypes>(
    select: (state: ChartState<T>) => V,
): Signal<V>;
export function injectChartSelector<V, T extends ChartTypes = ChartTypes>(
    select: (state: ChartState<T>) => V,
    options: ChartSelectorOptions<V, T> & {
        chart: ChartRef<T> | ChartContextValue<T> | null;
    },
): Signal<V | undefined>;
export function injectChartSelector<V, T extends ChartTypes = ChartTypes>(
    select: (state: ChartState<T>) => V,
    options: ChartSelectorOptions<V, T>,
): Signal<V>;
export function injectChartSelector<V, T extends ChartTypes = ChartTypes>(
    select: (state: ChartState<T>) => V,
    options: ChartSelectorOptions<V, T> = {},
): Signal<V | undefined> {
    const inside = inject(CHART_INTERNAL, { optional: true });
    const outside = "chart" in options;
    if (!outside && !inside) {
        throw new Error(
            "injectChartSelector must be inside [chartRoot] or get `chart`",
        );
    }
    const given = options.chart as ChartRef | ChartContextValue | null;
    const model = computed(() => {
        if (!outside) return inside?.current().model;
        if (!given) return undefined;
        return "model" in given ? given.model : given.current?.model;
    });
    // outside a root, its own subscription to the model it reads
    const tick = signal(0);
    if (outside) {
        effect((onCleanup) => {
            const current = model();
            if (!current) return;
            untracked(() => tick.update((n) => n + 1));
            onCleanup(current.subscribe(() => tick.update((n) => n + 1)));
        });
    }
    const equal = (options.equal ?? Object.is) as (
        a: V | undefined,
        b: V | undefined,
    ) => boolean;
    return computed<V | undefined>(
        () => {
            if (outside) tick();
            else inside?.ticks.model();
            const current = model();
            return current
                ? select(current.get("chart-state") as ChartState<T>)
                : undefined;
        },
        { equal },
    );
}
