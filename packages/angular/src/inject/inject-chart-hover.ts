import type { Signal } from "@angular/core";
import type { ChartTypes, Hover } from "@fragiola/charts";
import { engineValue, injectChartInternal } from "./internal.ts";

/** The pointer over the plot and the point under it (null when the pointer is elsewhere), as a signal. */
export function injectChartHover<
    T extends ChartTypes = ChartTypes,
>(): Signal<Hover<T> | null> {
    return engineValue(injectChartInternal(), ["hover"], (engine) =>
        engine.get("hover"),
    ) as Signal<Hover<T> | null>;
}
