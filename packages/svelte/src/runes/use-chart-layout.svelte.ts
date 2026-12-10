import type { BufferView } from "@fragiola/charts";
import { type ChartValue, useEngineValue } from "./internal.svelte.js";

/**
 * The marks, guides and frame of the chart's layout (polar, hierarchy, ...), or undefined for a
 * cartesian chart (`current`): the engine's `view.layout`, a `BufferView`. For the app's own
 * elements: a donut's centre slot, a label per guide.
 */
export function useChartLayout(): ChartValue<BufferView | undefined> {
    return useEngineValue(["view"], (engine) => engine.get("view").layout);
}
