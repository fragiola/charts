import { computed, type Signal } from "@angular/core";
import { type ChartInternal, injectChartInternal } from "./internal.ts";

/** @internal Whether a chart has no data. */
export function chartEmpty(internal: ChartInternal): Signal<boolean> {
    return computed(() => {
        internal.ticks.model();
        internal.ticks.data();
        const { model, data } = internal.current();
        return !model
            .get("chart-state")
            .series.some((series) => (data.get(series.id)?.length ?? 0) > 0);
    });
}

/**
 * Whether the chart has no data, as a signal: no series of its document has a point in the data
 * store (a hidden series' points count: hiding every series is not an empty chart). It changes
 * only with the emptiness, never on an append or a replacement that keeps it.
 */
export function injectChartEmpty(): Signal<boolean> {
    return chartEmpty(injectChartInternal());
}
