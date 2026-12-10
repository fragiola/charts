import type { ChartTypes, HoverTarget } from "@fragiola/charts";
import type { ComputedRef } from "vue";
import { useEngineValue } from "./internal.ts";

/**
 * Every visible series' point at the hover's place on its category or x axis (empty while
 * nothing is hovered): the data of a tooltip, or of a readout outside the plot, that lists all
 * the series at one x. `useChartHover().value.target` is the nearest point alone.
 */
export function useChartHoverPoints<
    T extends ChartTypes = ChartTypes,
>(): ComputedRef<readonly HoverTarget<T>[]> {
    return useEngineValue(["hover", "view"], (engine) =>
        engine.get("hover-points"),
    ) as ComputedRef<readonly HoverTarget<T>[]>;
}
