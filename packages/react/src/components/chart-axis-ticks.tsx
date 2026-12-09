import type { AxisView, ChartTypes, Tick } from "@fragiola/charts";
import type * as React from "react";
import { useChartContext, useModelValue } from "../hooks/internal.ts";
import type { ChartAxisState } from "../hooks/use-chart-axis.ts";
import { MemoCall } from "../utils/memo-call.tsx";
import { useAxisContext } from "./chart-axis.tsx";
import { ChartAxisTick } from "./chart-axis-tick.tsx";
import { ChartAxisTickLabel } from "./chart-axis-tick-label.tsx";
import { ChartAxisTickMark } from "./chart-axis-tick-mark.tsx";

/** What a tick formatter is given beside the axis. */
export interface ChartTickFormatOptions {
    /** a band axis' categories, from its descriptor: a band tick's label is its category */
    readonly categories?: readonly string[];
}

/**
 * Formats an axis' ticks: one entry per tick of `axis.ticks`, in order, each with its label as
 * lines. `formatAxisTicks` of `@fragiola/charts-react/format` is one.
 */
export type ChartTickFormatter<T extends ChartTypes = ChartTypes> = (
    axis: AxisView<T>,
    options: ChartTickFormatOptions,
) => readonly { readonly lines: readonly string[] }[];

export interface ChartAxisTicksProps<T extends ChartTypes = ChartTypes> {
    /**
     * Called per tick; return a `Chart.AxisTick` with the app's mark and text. Pass a stable
     * function (declared at module level, or `useCallback`): an inline one calls every tick
     * again on each render of the app. Without it, every tick is a `Chart.AxisTick` holding a
     * `Chart.AxisTickMark` and, when `format` is given, a `Chart.AxisTickLabel` with its value.
     */
    children?: (tick: Tick, axis: ChartAxisState<T>) => React.ReactNode;
    /**
     * the default ticks' labels: a formatter of the axis' values (`formatAxisTicks`). The main
     * entry formats nothing itself: `ChartAxisTickLabels` of `@fragiola/charts-react/format`
     * is this part with the `Intl` formatter in place
     */
    format?: ChartTickFormatter<T>;
}

/**
 * `Chart.AxisTicks`: an axis' ticks, inside `Chart.Axis` (beside `Chart.AxisLine`). It renders
 * no element of its own: a `Chart.AxisTick` per tick, the app's (the children function) or the
 * default one.
 */
export function ChartAxisTicks<T extends ChartTypes = ChartTypes>(
    props: ChartAxisTicksProps<T>,
): React.ReactElement {
    const { children, format } = props as unknown as ChartAxisTicksProps;
    const axis = useAxisContext("AxisTicks");
    if (children) {
        return (
            <>
                {axis.ticks.map((tick) => (
                    <MemoCall
                        key={tick.value}
                        render={children}
                        args={[tick, axis]}
                    />
                ))}
            </>
        );
    }
    return format ? (
        <FormattedTicks axis={axis} format={format} />
    ) : (
        <>
            {axis.ticks.map((tick) => (
                <ChartAxisTick key={tick.value} tick={tick}>
                    <ChartAxisTickMark />
                </ChartAxisTick>
            ))}
        </>
    );
}

/** The default ticks with their formatted values. */
function FormattedTicks(props: {
    axis: ChartAxisState;
    format: ChartTickFormatter;
}) {
    const { axis, format } = props;
    const { model } = useChartContext();
    const categories = useModelValue(
        () => model.get("axis-by", { id: axis.axisId })?.categories,
    );
    const labels = axis.axis
        ? format(axis.axis, categories ? { categories } : {})
        : [];
    return (
        <>
            {axis.ticks.map((tick, index) => (
                <ChartAxisTick key={tick.value} tick={tick}>
                    <ChartAxisTickMark />
                    <ChartAxisTickLabel lines={labels[index]?.lines ?? []} />
                </ChartAxisTick>
            ))}
        </>
    );
}
