import type { ChartTypes, Hover } from "@fragiola/charts";
import type { ComputedRef } from "vue";
import { useEngineValue } from "./internal.ts";

/** The pointer over the plot and the point under it (null when the pointer is elsewhere). */
export function useChartHover<
    T extends ChartTypes = ChartTypes,
>(): ComputedRef<Hover<T> | null> {
    return useEngineValue(["hover"], (engine) =>
        engine.get("hover"),
    ) as ComputedRef<Hover<T> | null>;
}
