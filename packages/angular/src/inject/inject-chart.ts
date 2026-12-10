import type { ChartTypes } from "@fragiola/charts";
import { type ChartContextValue, injectChartInternal } from "./internal.ts";

/**
 * The chart's model, engine and data, from inside `[chartRoot]` (call it in an injection context:
 * a field or a constructor). With the app's registry (`injectChart<Types>()`), their series and
 * axis ids are typed. Its fields are read when used: the root makes another model and engine for
 * another document, model or data, and a computed or a template that reads `chart.model` follows
 * it.
 */
export function injectChart<
    T extends ChartTypes = ChartTypes,
>(): ChartContextValue<T> {
    const internal = injectChartInternal();
    return {
        get model() {
            return internal.current().model;
        },
        get engine() {
            return internal.current().engine;
        },
        get data() {
            return internal.current().data;
        },
    } as ChartContextValue<T>;
}
