import type { ChartTypes } from "@fragiola/charts";
import { type ChartContextValue, useChartInternal } from "./internal.ts";

/**
 * The chart's model, engine and data, from inside `Chart.Root`. With the app's registry
 * (`useChart<Types>()`), their series and axis ids are typed. Call it in `setup`. Its fields are
 * read when used: the root makes another model and engine for another document, model or data,
 * and a render or a computed that reads `chart.model` follows it.
 */
export function useChart<
    T extends ChartTypes = ChartTypes,
>(): ChartContextValue<T> {
    const internal = useChartInternal();
    return {
        get model() {
            return internal.current.value.model;
        },
        get engine() {
            return internal.current.value.engine;
        },
        get data() {
            return internal.current.value.data;
        },
    } as ChartContextValue<T>;
}
