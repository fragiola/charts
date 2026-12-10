import type { Signal } from "@angular/core";
import {
    brushView,
    type ChartBrushView,
    type ChartTypes,
    sameBrushView,
} from "@fragiola/charts";
import {
    type ChartInternal,
    chartValue,
    injectChartInternal,
} from "./internal.ts";

/** @internal The brush as drawn of a chart. */
export function chartBrush(
    internal: ChartInternal,
): Signal<ChartBrushView | null> {
    // the engine emits "view" after every commit, so the brush is read again with the view
    return chartValue(
        internal,
        ["view"],
        (chart) => {
            const view = chart.engine.get("view");
            return brushView(chart.model.get("brush"), view.plot, view.axisBy);
        },
        sameBrushView,
    );
}

/**
 * The brush as drawn, or null while there is none: its rectangle and its ranges in pixels, on
 * any axis (a range on a band axis is in band places), as a signal. For the app's own brush markup
 * (a label of the range, a custom handle).
 */
export function injectChartBrush<
    T extends ChartTypes = ChartTypes,
>(): Signal<ChartBrushView<T> | null> {
    return chartBrush(
        injectChartInternal(),
    ) as Signal<ChartBrushView<T> | null>;
}
