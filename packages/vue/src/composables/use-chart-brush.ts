import {
    brushView,
    type ChartBrushView,
    type ChartTypes,
    sameBrushView,
} from "@fragiola/charts";
import type { ComputedRef } from "vue";
import { chartValue, useChartInternal } from "./internal.ts";

/**
 * The brush as drawn, or null while there is none: its rectangle and its ranges in pixels, on
 * any axis (a range on a band axis is in band places). Read again when the brush or its pixels
 * change. For the app's own brush markup (a label of the range, a custom handle).
 */
export function useChartBrush<
    T extends ChartTypes = ChartTypes,
>(): ComputedRef<ChartBrushView<T> | null> {
    // the engine emits "view" after every commit, so the brush is read again with the view
    return chartValue(
        useChartInternal(),
        ["view"],
        (chart) => {
            const view = chart.engine.get("view");
            return brushView(chart.model.get("brush"), view.plot, view.axisBy);
        },
        sameBrushView,
    ) as ComputedRef<ChartBrushView<T> | null>;
}
