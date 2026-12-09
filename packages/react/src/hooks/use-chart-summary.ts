import type { ChartSummary, ChartTypes } from "@fragiola/charts";
import { useEngineValue } from "./internal.ts";

/**
 * What the chart holds, as data (`engine.get("summary")`): the series with their kinds, point
 * counts and extents, and the axes. The app writes its own summary from it (the element the
 * plot's `aria-describedby` points at); the library never writes the sentence. Re-read when the
 * series, the axes or the data change.
 *
 * ```tsx
 * function Summary({ id }: { id: string }) {
 *     const { shown, points } = useChartSummary();
 *     return <p id={id}>{shown} series, {points} points.</p>;
 * }
 * ```
 */
export function useChartSummary<
    T extends ChartTypes = ChartTypes,
>(): ChartSummary<T> {
    return useEngineValue(["view"], (engine) =>
        engine.get("summary"),
    ) as unknown as ChartSummary<T>;
}
