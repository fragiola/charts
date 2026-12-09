import type { AxisView, ChartTypes } from "@fragiola/charts";
import { type ComputedRef, computed, inject } from "vue";
import type {
    ChartTickFormatOptions,
    ChartTickFormatter,
} from "../components/chart-axis-ticks.ts";
import { ChartKey } from "./internal.ts";

/**
 * What the default parts write values with: the ticks of a `Chart.Axis` with no slot, and the
 * values of a `Chart.Tooltip` with none. The main entry formats nothing itself: an app passes a
 * formatter of its own (or, with the `/format` entry, the `Intl` one).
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
 * The `format` given to `Chart.Root`, or undefined (outside a root too): what the default parts
 * write values with.
 */
export function useChartFormat<
    T extends ChartTypes = ChartTypes,
>(): ComputedRef<ChartFormat<T> | undefined> {
    const internal = inject(ChartKey, null);
    return computed(
        () => internal?.format() as unknown as ChartFormat<T> | undefined,
    );
}
