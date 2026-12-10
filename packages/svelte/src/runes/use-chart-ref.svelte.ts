import type { ChartTypes } from "@fragiola/charts";
import type { ChartContextValue } from "../utils/context.js";

/**
 * A chart's model, engine and data, for the components outside its `Chart.Root` (a toolbar, a
 * side panel): `current` is null until the chart is mounted and after it is gone, and another
 * object when the root makes another model or engine. `current` is reactive: a template or a
 * `$derived` that reads it follows the root.
 */
export interface ChartRef<T extends ChartTypes = ChartTypes> {
    readonly current: ChartContextValue<T> | null;
}

/** the setter behind each chart ref, which only `Chart.Root` calls */
const setters = new WeakMap<
    object,
    (value: ChartContextValue | null) => void
>();

/**
 * An external ref to a chart: give it to `Chart.Root` (`chartRef`) and read the chart from any
 * component, wherever it is.
 *
 * ```svelte
 * <script lang="ts">
 *     const chart = useChartRef<Types>();
 *     const zoomed = useChartSelector(isZoomed, { chart });
 * </script>
 *
 * <button disabled={!zoomed.current} onclick={() => chart.current?.model.run("viewport.reset", {})}>…</button>
 * <Chart.Root chartRef={chart} …>…</Chart.Root>
 * ```
 */
export function useChartRef<T extends ChartTypes = ChartTypes>(): ChartRef<T> {
    let value = $state.raw<ChartContextValue | null>(null);
    const chart = Object.freeze({
        get current() {
            return value;
        },
    });
    setters.set(chart, (next) => {
        value = next;
    });
    return chart as unknown as ChartRef<T>;
}

/**
 * @internal Hands a chart to the `chartRef` of its root (a chart ref of `useChartRef`, or a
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
    const set = setters.get(ref);
    if (!set) {
        throw new TypeError(
            "Chart.Root: `chartRef` takes a chart ref of useChartRef, or a function",
        );
    }
    set(chart);
    return () => set(null);
}
