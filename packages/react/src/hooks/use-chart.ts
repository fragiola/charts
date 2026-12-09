import type { ChartTypes } from "@fragiola/charts";
import { type ChartContextValue, useChartContext } from "./internal.ts";

/**
 * The chart's model, engine and data, from inside `Chart.Root`. With the app's registry
 * (`useChart<Types>()`), their series and axis ids are typed.
 */
export function useChart<
    T extends ChartTypes = ChartTypes,
>(): ChartContextValue<T> {
    return useChartContext<T>();
}
