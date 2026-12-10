import {
    brushView,
    type ChartBrushView,
    type ChartTypes,
    sameBrushView,
} from "@fragiola/charts";
import { useChartInternal } from "../utils/context.js";
import { type ChartValue, chartValue } from "./internal.svelte.js";

/**
 * The brush as drawn (`current`), or null while there is none: its rectangle and its ranges in
 * pixels, on any axis (a range on a band axis is in band places). It changes when the brush or its
 * pixels change. For the app's own brush markup (a label of the range, a custom handle).
 */
export function useChartBrush<
    T extends ChartTypes = ChartTypes,
>(): ChartValue<ChartBrushView<T> | null> {
    // the engine emits "view" after every commit, so the brush is read again with the view
    return chartValue(
        useChartInternal(),
        ["view"],
        (chart) => {
            const view = chart.engine.get("view");
            return brushView(chart.model.get("brush"), view.plot, view.axisBy);
        },
        sameBrushView,
    ) as unknown as ChartValue<ChartBrushView<T> | null>;
}
