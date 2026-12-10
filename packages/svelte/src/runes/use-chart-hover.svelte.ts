import type { ChartTypes, Hover } from "@fragiola/charts";
import { type ChartValue, useEngineValue } from "./internal.svelte.js";

/** The pointer over the plot and the point under it (`current`: null when the pointer is elsewhere). */
export function useChartHover<
    T extends ChartTypes = ChartTypes,
>(): ChartValue<Hover<T> | null> {
    return useEngineValue(["hover"], (engine) =>
        engine.get("hover"),
    ) as unknown as ChartValue<Hover<T> | null>;
}
