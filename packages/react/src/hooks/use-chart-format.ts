import type { AxisView, ChartTypes } from "@fragiola/charts";
import * as React from "react";
import type {
    ChartTickFormatOptions,
    ChartTickFormatter,
} from "../components/chart-axis-ticks.tsx";

/**
 * What the default parts write values with: the ticks of a `Chart.Axis` with no children, and
 * the values of a `Chart.Tooltip` with none. The main entry formats nothing itself:
 * `chartFormat()` of `@fragiola/charts-react/format` is one (`Intl`, the app's locale), and an
 * app may write its own.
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

/** @internal The `format` of the enclosing `Chart.Root`. */
export const FormatContext = React.createContext<ChartFormat | undefined>(
    undefined,
);

/** The `format` given to `Chart.Root`, or undefined: what the default parts write values with. */
export function useChartFormat<T extends ChartTypes = ChartTypes>():
    | ChartFormat<T>
    | undefined {
    return React.useContext(FormatContext) as unknown as
        | ChartFormat<T>
        | undefined;
}
