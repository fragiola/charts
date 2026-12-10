import type { ChartTypes, HoverTarget } from "@fragiola/charts";
import { type ChartValue, useEngineValue } from "./internal.svelte.js";

/**
 * Every visible series' point at the hover's place on its category or x axis (`current`: empty
 * while nothing is hovered): the data of a tooltip, or of a readout outside the plot, that lists
 * all the series at one x. `useChartHover().current.target` is the nearest point alone.
 */
export function useChartHoverPoints<
    T extends ChartTypes = ChartTypes,
>(): ChartValue<readonly HoverTarget<T>[]> {
    return useEngineValue(["hover", "view"], (engine) =>
        engine.get("hover-points"),
    ) as unknown as ChartValue<readonly HoverTarget<T>[]>;
}
