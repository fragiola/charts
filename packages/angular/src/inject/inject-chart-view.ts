import type { Signal } from "@angular/core";
import type { ChartTypes, ChartView } from "@fragiola/charts";
import {
    type ChartInternal,
    engineValue,
    injectChartInternal,
} from "./internal.ts";

/** @internal The view of a chart. */
export function chartView(internal: ChartInternal): Signal<ChartView> {
    return engineValue(internal, ["view"], (engine) => engine.get("view"));
}

/** The view the engine computed, as a signal (a new value on every view change: a zoom frame, a resize). */
export function injectChartView<T extends ChartTypes = ChartTypes>(): Signal<
    ChartView<T>
> {
    return chartView(injectChartInternal()) as unknown as Signal<ChartView<T>>;
}
