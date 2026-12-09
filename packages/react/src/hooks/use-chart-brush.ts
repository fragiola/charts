import {
    brushView,
    type ChartBrushView,
    type ChartTypes,
    sameBrushView,
} from "@fragiola/charts";
import { useChartContext, useEngineValue } from "./internal.ts";

/**
 * The brush as drawn, or null while there is none: its rectangle and its ranges in pixels, on
 * any axis (a range on a band axis is in band places). Re-renders when the brush or its pixels
 * change. For the app's own brush markup (a label of the range, a custom handle).
 */
export function useChartBrush<
    T extends ChartTypes = ChartTypes,
>(): ChartBrushView<T> | null {
    const { model } = useChartContext();
    // the engine emits "view" after every commit, so the brush is re-read with the view
    return useEngineValue(
        ["view"],
        (engine) => {
            const view = engine.get("view");
            return brushView(model.get("brush"), view.plot, view.axisBy);
        },
        sameBrushView,
    ) as ChartBrushView<T> | null;
}
