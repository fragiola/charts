import type { Signal } from "@angular/core";
import type { ChartTypes, HoverTarget } from "@fragiola/charts";
import { engineValue, injectChartInternal } from "./internal.ts";

/**
 * Every visible series' point at the hover's place on its category or x axis (empty while
 * nothing is hovered), as a signal: the data of a tooltip, or of a readout outside the plot, that
 * lists all the series at one x. `injectChartHover()().target` is the nearest point alone.
 */
export function injectChartHoverPoints<
    T extends ChartTypes = ChartTypes,
>(): Signal<readonly HoverTarget<T>[]> {
    return engineValue(injectChartInternal(), ["hover", "view"], (engine) =>
        engine.get("hover-points"),
    ) as Signal<readonly HoverTarget<T>[]>;
}
