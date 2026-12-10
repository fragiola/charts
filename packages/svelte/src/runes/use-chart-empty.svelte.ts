import { useChartInternal } from "../utils/context.js";
import { type ChartValue, chartValue } from "./internal.svelte.js";

/**
 * Whether the chart has no data (`current`): no series of its document has a point in the data
 * store (a hidden series' points count: hiding every series is not an empty chart). It reads the
 * emptiness alone: what reads it updates when it changes, never on an append or a replacement
 * that keeps it.
 */
export function useChartEmpty(): ChartValue<boolean> {
    return chartValue(
        useChartInternal(),
        ["model", "data"],
        ({ model, data }) =>
            !model
                .get("chart-state")
                .series.some(
                    (series) => (data.get(series.id)?.length ?? 0) > 0,
                ),
    );
}
