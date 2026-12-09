import type { ChartTypes, ChartView } from "@fragiola/charts";
import type { ComputedRef } from "vue";
import { useEngineValue } from "./internal.ts";

/** The view the engine computed (read again on every view change: a zoom frame, a resize). */
export function useChartView<T extends ChartTypes = ChartTypes>(): ComputedRef<
    ChartView<T>
> {
    return useEngineValue(["view"], (engine) =>
        engine.get("view"),
    ) as unknown as ComputedRef<ChartView<T>>;
}
