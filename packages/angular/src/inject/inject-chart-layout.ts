import type { Signal } from "@angular/core";
import type { BufferView } from "@fragiola/charts";
import {
    type ChartInternal,
    engineValue,
    injectChartInternal,
} from "./internal.ts";

/** @internal The layout's view of a chart. */
export function chartLayout(
    internal: ChartInternal,
): Signal<BufferView | undefined> {
    return engineValue(
        internal,
        ["view"],
        (engine) => engine.get("view").layout,
    );
}

/**
 * The marks, guides and frame of the chart's layout (polar, hierarchy, ...), or undefined for a
 * cartesian chart, as a signal: the engine's `view.layout`, a `BufferView`. For the app's own
 * elements: a donut's centre, a label per guide.
 */
export function injectChartLayout(): Signal<BufferView | undefined> {
    return chartLayout(injectChartInternal());
}
