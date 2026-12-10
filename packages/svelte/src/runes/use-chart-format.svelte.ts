import type { ChartTypes } from "@fragiola/charts";
import { type ChartFormat, findChartInternal } from "../utils/context.js";
import type { ChartValue } from "./internal.svelte.js";

/**
 * The `format` given to `Chart.Root` (`current`), or undefined (outside a root too): what the
 * default parts write values with.
 */
export function useChartFormat<T extends ChartTypes = ChartTypes>(): ChartValue<
    ChartFormat<T> | undefined
> {
    const internal = findChartInternal();
    return {
        get current() {
            return internal?.format as unknown as ChartFormat<T> | undefined;
        },
    };
}
