import type { ChartSummary, ChartTypes } from "@fragiola/charts";
import { type ChartValue, useEngineValue } from "./internal.svelte.js";

/**
 * What the chart holds, as data (`engine.get("summary")`, `current`): the series with their
 * kinds, point counts and extents, and the axes. The app writes its own summary from it (the
 * element the plot's `aria-describedby` points at); the library never writes the sentence. Read
 * again when the series, the axes or the data change.
 *
 * ```svelte
 * <script lang="ts">
 *     const summary = useChartSummary();
 * </script>
 * <p {id}>{summary.current.shown} series, {summary.current.points} points.</p>
 * ```
 */
export function useChartSummary<
    T extends ChartTypes = ChartTypes,
>(): ChartValue<ChartSummary<T>> {
    return useEngineValue(["view"], (engine) =>
        engine.get("summary"),
    ) as unknown as ChartValue<ChartSummary<T>>;
}
