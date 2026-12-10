import type { Signal } from "@angular/core";
import type { ChartSummary, ChartTypes } from "@fragiola/charts";
import { engineValue, injectChartInternal } from "./internal.ts";

/**
 * What the chart holds, as data (`engine.get("summary")`), as a signal: the series with their
 * kinds, point counts and extents, and the axes. The app writes its own summary from it (the
 * element the plot's `aria-describedby` points at); the library never writes the sentence.
 */
export function injectChartSummary<T extends ChartTypes = ChartTypes>(): Signal<
    ChartSummary<T>
> {
    return engineValue(injectChartInternal(), ["view"], (engine) =>
        engine.get("summary"),
    ) as unknown as Signal<ChartSummary<T>>;
}
