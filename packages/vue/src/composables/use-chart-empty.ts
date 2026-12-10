import { type ComputedRef, computed } from "vue";
import { useChartInternal } from "./internal.ts";

/**
 * Whether the chart has no data: no series of its document has a point in the data store
 * (a hidden series' points count: hiding every series is not an empty chart). It reads the
 * emptiness alone: a render that reads it re-runs when it changes, never on an append or a
 * replacement that keeps it.
 */
export function useChartEmpty(): ComputedRef<boolean> {
    const internal = useChartInternal();
    return computed(() => {
        internal.ticks.model.value;
        internal.ticks.data.value;
        const { model, data } = internal.current.value;
        return !model
            .get("chart-state")
            .series.some((series) => (data.get(series.id)?.length ?? 0) > 0);
    });
}
