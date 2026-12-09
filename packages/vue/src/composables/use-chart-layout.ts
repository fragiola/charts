import type { BufferView } from "@fragiola/charts";
import type { ComputedRef } from "vue";
import { useEngineValue } from "./internal.ts";

/**
 * The marks, guides and frame of the chart's layout (polar, hierarchy, ...), or undefined for a
 * cartesian chart: the engine's `view.layout`, a `BufferView` (a `LayoutView` with its buffers,
 * `markOf` and `hit`). For the app's own elements: a donut's centre slot, a label per guide.
 */
export function useChartLayout(): ComputedRef<BufferView | undefined> {
    return useEngineValue(["view"], (engine) => engine.get("view").layout);
}
