import { signal, type WritableSignal } from "@angular/core";
import type { ChartTypes } from "@fragiola/charts";
import type { ChartContextValue } from "./internal.ts";

/**
 * A chart's model, engine and data, for the components outside its `[chartRoot]` (a toolbar, a
 * side panel): `current` is null until the chart is rendered and after it is gone, and another
 * object when the root makes another model or engine. `current` reads a signal: a template, a
 * computed or an effect that reads it follows it.
 */
export interface ChartRef<T extends ChartTypes = ChartTypes> {
    readonly current: ChartContextValue<T> | null;
}

/** the signal behind each chart ref, which only `[chartRoot]` sets */
const values = new WeakMap<object, WritableSignal<ChartContextValue | null>>();

/**
 * An external ref to a chart: give it to `[chartRoot]` (`[chartRef]`) and read the chart from
 * any component, wherever it is. It needs no injection context: a field of the component that
 * holds both is the usual place.
 *
 * ```ts
 * readonly chart = injectChartRef<Types>();
 * readonly zoomed = injectChartSelector(isZoomed, { chart: this.chart });
 * ```
 */
export function injectChartRef<
    T extends ChartTypes = ChartTypes,
>(): ChartRef<T> {
    const value = signal<ChartContextValue | null>(null);
    const chart = {
        get current() {
            return value();
        },
    };
    values.set(chart, value);
    return chart as unknown as ChartRef<T>;
}

/**
 * @internal Hands a chart to the `chartRef` of its root (a chart ref of `injectChartRef`, or a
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
    const value = values.get(ref);
    if (!value) {
        throw new TypeError(
            "[chartRoot]: `chartRef` takes a chart ref of injectChartRef, or a function",
        );
    }
    value.set(chart);
    return () => {
        if (value() === chart) value.set(null);
    };
}
