import type { ChartTypes } from "@fragiola/charts";
import { markRaw, type ShallowRef, shallowRef, toRaw } from "vue";
import type { ChartContextValue } from "./internal.ts";

/**
 * A chart's model, engine and data, for the components outside its `Chart.Root` (a toolbar, a
 * side panel): `value` is null until the chart is mounted and after it is gone, and another
 * object when the root makes another model or engine. `value` is reactive: a render that reads it
 * runs again when it changes.
 *
 * It is not a Vue ref: a template does not unwrap it, so `:chart-ref="chart"` passes the handle
 * itself, and the template reads `chart.value`, as a script does.
 */
export interface ChartRef<T extends ChartTypes = ChartTypes> {
    readonly value: ChartContextValue<T> | null;
}

/** the reactive value behind each chart ref, which only `Chart.Root` sets */
const values = new WeakMap<object, ShallowRef<ChartContextValue | null>>();

/**
 * An external ref to a chart: give it to `Chart.Root` (`chart-ref`) and read the chart from any
 * component, wherever it is.
 *
 * ```vue
 * <script setup lang="ts">
 * const chart = useChartRef<Types>();
 * const zoomed = useChartSelector(isZoomed, { chart });
 * </script>
 * <template>
 *     <button :disabled="!zoomed" @click="chart.value?.model.run('viewport.reset', {})" />
 *     <Chart.Root :chart-ref="chart" … />
 * </template>
 * ```
 */
export function useChartRef<T extends ChartTypes = ChartTypes>(): ChartRef<T> {
    const value = shallowRef<ChartContextValue | null>(null);
    // a plain object, never made reactive: a template neither unwraps it nor wraps it in a proxy
    const chart = markRaw({
        get value() {
            return value.value;
        },
    });
    values.set(chart, value);
    return chart as unknown as ChartRef<T>;
}

/**
 * @internal Hands a chart to the `chart-ref` of its root (a chart ref of `useChartRef`, or a
 * function called with the chart and then with null). Returns the cleanup.
 */
export function attachChartRef(
    ref: ChartRef | ((chart: ChartContextValue | null) => void) | undefined,
    chart: ChartContextValue,
): () => void {
    if (!ref) return () => {};
    if (typeof ref === "function") {
        ref(chart);
        return () => ref(null);
    }
    const value = values.get(toRaw(ref));
    if (!value) {
        throw new TypeError(
            "Chart.Root: `chart-ref` takes a chart ref of useChartRef, or a function",
        );
    }
    value.value = chart;
    return () => {
        if (value.value === chart) value.value = null;
    };
}
