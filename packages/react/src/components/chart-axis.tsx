import type { ChartTypes } from "@fragiola/charts";
import * as React from "react";
import {
    type AxisEdge,
    type ChartAxisState,
    useChartAxis,
} from "../hooks/use-chart-axis.ts";
import { useChartFormat } from "../hooks/use-chart-format.ts";
import { type SvgPartProps, useRenderElement } from "../utils/use-render.ts";
import { ChartAxisLine } from "./chart-axis-line.tsx";
import { ChartAxisTicks } from "./chart-axis-ticks.tsx";

export type ChartAxisProps<T extends ChartTypes = ChartTypes> = SvgPartProps<
    ChartAxisState<T>,
    SVGGElement
> & {
    axisId: T["axisId"];
    /** the plot edge it is drawn on (default: `bottom` for x, `start` for y) */
    edge?: AxisEdge;
    /**
     * the axis' parts: `Chart.AxisLine`, `Chart.AxisTicks`, the app's own title. Without any:
     * a `Chart.AxisLine` and the default `Chart.AxisTicks`, labelled when `Chart.Root` has a
     * `format`
     */
    children?: React.ReactNode;
};

/** The axis of the enclosing `Chart.Axis`. */
export const AxisContext = React.createContext<ChartAxisState | null>(null);

/** @internal The enclosing `Chart.Axis`' state; throws outside one (a wiring mistake). */
export function useAxisContext(part: string): ChartAxisState {
    const axis = React.useContext(AxisContext);
    if (!axis) throw new Error(`Chart.${part} must be inside <Chart.Axis>`);
    return axis;
}

/**
 * `Chart.Axis`: an axis' `g` on a plot edge (`data-axis-id`, `data-dimension`, `data-edge`,
 * `data-zoomed`), around its line and its ticks:
 *
 * ```tsx
 * <Chart.Axis axisId="time">
 *     <Chart.AxisLine />
 *     <Chart.AxisTicks>{timeTick}</Chart.AxisTicks>
 * </Chart.Axis>
 * ```
 *
 * With no children it draws both itself: `<Chart.Axis axisId="time" />`.
 */
export function ChartAxis<T extends ChartTypes = ChartTypes>(
    props: ChartAxisProps<T>,
): React.ReactElement {
    const { axisId, edge, children, ...rest } = props;
    const { state, props: own } = useChartAxis<T>(axisId, edge);
    const format = useChartFormat();
    return useRenderElement("g", rest, {
        state,
        props: {
            ...own,
            "data-charts-part": "axis",
            children: (
                <AxisContext.Provider value={state as ChartAxisState}>
                    {children ?? (
                        <>
                            <ChartAxisLine />
                            <ChartAxisTicks format={format?.ticks} />
                        </>
                    )}
                </AxisContext.Provider>
            ),
        },
    });
}
