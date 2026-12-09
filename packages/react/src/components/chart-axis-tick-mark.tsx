import type { ChartTypes } from "@fragiola/charts";
import type * as React from "react";
import {
    dataAttributes,
    type SvgPartProps,
    useRenderElement,
} from "../utils/use-render.ts";
import {
    type ChartAxisTickState,
    useAxisTickContext,
} from "./chart-axis-tick.tsx";

export type ChartAxisTickMarkProps<T extends ChartTypes = ChartTypes> =
    SvgPartProps<
        ChartAxisTickState<T>,
        SVGLineElement,
        "x1" | "x2" | "y1" | "y2"
    > & {
        /** how far it reaches away from the plot, in pixels (default 6); negative: into the plot */
        length?: number;
    };

/**
 * `Chart.AxisTickMark`: a tick's `line`, from the axis' edge away from the plot (down on a
 * bottom axis, towards the inline start on a start axis, mirrored in rtl). Inside
 * `Chart.AxisTick`. Unstyled: it has no stroke until the app gives one.
 */
export function ChartAxisTickMark<T extends ChartTypes = ChartTypes>(
    props: ChartAxisTickMarkProps<T>,
): React.ReactElement {
    const { length = 6, ...rest } = props as unknown as ChartAxisTickMarkProps;
    const state = useAxisTickContext("AxisTickMark");
    const { axis } = state;
    const [x, y] = outward(axis.edge, axis.direction);
    return useRenderElement("line", rest, {
        state,
        props: {
            ...dataAttributes({
                "charts-part": "axis-tick-mark",
                "axis-id": axis.axisId,
                dimension: axis.dimension,
            }),
            x1: 0,
            y1: 0,
            x2: x * length,
            y2: y * length,
        },
    });
}

/** @internal The unit vector pointing away from the plot on an edge. */
export function outward(
    edge: ChartAxisTickState["axis"]["edge"],
    direction: ChartAxisTickState["axis"]["direction"],
): readonly [number, number] {
    switch (edge) {
        case "top":
            return [0, -1];
        case "bottom":
            return [0, 1];
        case "start":
            return [direction === "rtl" ? 1 : -1, 0];
        case "end":
            return [direction === "rtl" ? -1 : 1, 0];
    }
}
