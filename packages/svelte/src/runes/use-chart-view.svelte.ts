import type { ChartTypes, ChartView } from "@fragiola/charts";
import { type ChartValue, useEngineValue } from "./internal.svelte.js";

/** The view the engine computed (`current`; read again on every view change: a zoom frame, a resize). */
export function useChartView<T extends ChartTypes = ChartTypes>(): ChartValue<
    ChartView<T>
> {
    return useEngineValue(["view"], (engine) =>
        engine.get("view"),
    ) as unknown as ChartValue<ChartView<T>>;
}
