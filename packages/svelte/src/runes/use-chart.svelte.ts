import type { ChartTypes } from "@fragiola/charts";
import { type ChartContextValue, useChartInternal } from "../utils/context.js";

/**
 * The chart's model, engine and data, from inside `Chart.Root`. With the app's registry
 * (`useChart<Types>()`), their series and axis ids are typed. Its members are getters that follow
 * the root (another `document` makes another model): read `chart.model`, never destructure it
 * once.
 */
export function useChart<
    T extends ChartTypes = ChartTypes,
>(): ChartContextValue<T> {
    const internal = useChartInternal();
    // the registry is the app's word for its own ids: nothing differs at run time
    return {
        get model() {
            return internal.chart.model;
        },
        get engine() {
            return internal.chart.engine;
        },
        get data() {
            return internal.chart.data;
        },
    } as unknown as ChartContextValue<T>;
}
