import type { ChartTypes, Tick } from "@fragiola/charts";
import * as React from "react";
import type { ChartAxisState } from "../hooks/use-chart-axis.ts";
import {
    dataAttributes,
    type SvgPartProps,
    useRenderElement,
} from "../utils/use-render.ts";
import { useAxisContext } from "./chart-axis.tsx";

/** A tick's state. */
export interface ChartAxisTickState<T extends ChartTypes = ChartTypes> {
    readonly tick: Tick;
    readonly axis: ChartAxisState<T>;
}

export type ChartAxisTickProps<T extends ChartTypes = ChartTypes> =
    SvgPartProps<ChartAxisTickState<T>, SVGGElement, "transform"> & {
        tick: Tick;
        /** the tick's mark and label: `Chart.AxisTickMark`, `Chart.AxisTickLabel`, the app's own */
        children?: React.ReactNode;
    };

/** The tick of the enclosing `Chart.AxisTick`. */
export const AxisTickContext = React.createContext<ChartAxisTickState | null>(
    null,
);

/** @internal The enclosing `Chart.AxisTick`'s state; throws outside one. */
export function useAxisTickContext(part: string): ChartAxisTickState {
    const tick = React.useContext(AxisTickContext);
    if (!tick) throw new Error(`Chart.${part} must be inside <Chart.AxisTick>`);
    return tick;
}

/**
 * `Chart.AxisTick`: a `g` moved to the tick, on the axis' edge (`data-edge` on the axis says
 * which). Draw its mark and text from `0, 0`, or use `Chart.AxisTickMark` and
 * `Chart.AxisTickLabel`, which point away from the plot by themselves.
 */
export function ChartAxisTick<T extends ChartTypes = ChartTypes>(
    props: ChartAxisTickProps<T>,
): React.ReactElement {
    const { tick, children, ...rest } = props as unknown as ChartAxisTickProps;
    const axis = useAxisContext("AxisTick");
    const state = React.useMemo(() => ({ tick, axis }), [tick, axis]);
    const transform =
        axis.dimension === "x"
            ? `translate(${tick.position} ${axis.edgePosition})`
            : `translate(${axis.edgePosition} ${tick.position})`;
    return useRenderElement("g", rest, {
        state,
        props: {
            ...dataAttributes({
                "charts-part": "axis-tick",
                "axis-id": axis.axisId,
                dimension: axis.dimension,
                value: tick.value,
            }),
            transform,
            children: (
                <AxisTickContext.Provider value={state}>
                    {children}
                </AxisTickContext.Provider>
            ),
        },
    });
}
