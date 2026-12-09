import type { ChartTypes } from "@fragiola/charts";
import type * as React from "react";
import type { ChartAxisState } from "../hooks/use-chart-axis.ts";
import {
    dataAttributes,
    type SvgPartProps,
    useRenderElement,
} from "../utils/use-render.ts";
import { useAxisContext } from "./chart-axis.tsx";

export type ChartAxisLineProps<T extends ChartTypes = ChartTypes> =
    SvgPartProps<ChartAxisState<T>, SVGLineElement, "x1" | "x2" | "y1" | "y2">;

/** `Chart.AxisLine`: the axis' `line` along the plot's edge. */
export function ChartAxisLine<T extends ChartTypes = ChartTypes>(
    props: ChartAxisLineProps<T>,
): React.ReactElement {
    const axis = useAxisContext("AxisLine");
    const { plot, edgePosition: at } = axis;
    const line =
        axis.dimension === "x"
            ? { x1: plot.x, x2: plot.x + plot.width, y1: at, y2: at }
            : { x1: at, x2: at, y1: plot.y, y2: plot.y + plot.height };
    return useRenderElement("line", props as ChartAxisLineProps, {
        state: axis,
        props: {
            ...dataAttributes({
                "charts-part": "axis-line",
                "axis-id": axis.axisId,
                dimension: axis.dimension,
            }),
            ...line,
        },
    });
}
