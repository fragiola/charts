import { computed, inject, type Signal } from "@angular/core";
import type { AxisView, ChartTypes } from "@fragiola/charts";
import type {
    ChartTickFormatOptions,
    ChartTickFormatter,
} from "../directives/chart-axis-ticks.ts";
import { CHART_INTERNAL } from "./internal.ts";

/**
 * What the default parts write values with: the ticks of a `[chartAxis]` with no content of the
 * app's, and the values of a `[chartTooltip]` with none. The main entry formats nothing itself: an
 * app passes a formatter of its own (or, with the `/format` entry, the `Intl` one).
 */
export interface ChartFormat<T extends ChartTypes = ChartTypes> {
    /** the labels of an axis' ticks: one entry per tick of `axis.ticks`, each as lines */
    readonly ticks: ChartTickFormatter<T>;
    /** one value of an axis as text (a band axis: its category) */
    readonly value: (
        axis: AxisView<T>,
        value: number,
        options: ChartTickFormatOptions,
    ) => string;
}

/**
 * The `format` given to `[chartRoot]`, as a signal (undefined outside a root too): what the
 * default parts write values with. Call it in an injection context.
 */
export function injectChartFormat<T extends ChartTypes = ChartTypes>(): Signal<
    ChartFormat<T> | undefined
> {
    const internal = inject(CHART_INTERNAL, { optional: true });
    return computed(
        () => internal?.chartFormat() as unknown as ChartFormat<T> | undefined,
    );
}
