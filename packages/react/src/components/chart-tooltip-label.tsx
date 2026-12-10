import type { ChartTypes } from "@fragiola/charts";
import type * as React from "react";
import { type HtmlPartProps, useRenderElement } from "../utils/use-render.ts";
import {
    type ChartTooltipItemState,
    useTooltipItemContext,
} from "./chart-tooltip-item.tsx";

export type ChartTooltipLabelProps<T extends ChartTypes = ChartTypes> =
    HtmlPartProps<ChartTooltipItemState<T>, HTMLSpanElement> & {
        /** the series' name; default: its id, the app's own string */
        children?: React.ReactNode;
    };

/**
 * `Chart.TooltipLabel`: a `span` with the series' name (`data-charts-part="tooltip-label"`),
 * inside `Chart.TooltipItem`. Without children it writes the series' id, the app's own string:
 * give the name as children when the id is not it.
 */
export function ChartTooltipLabel<T extends ChartTypes = ChartTypes>(
    props: ChartTooltipLabelProps<T>,
): React.ReactElement {
    const { children, ...rest } = props as unknown as ChartTooltipLabelProps;
    const state = useTooltipItemContext("TooltipLabel");
    return useRenderElement("span", rest, {
        state,
        props: {
            "data-charts-part": "tooltip-label",
            children: children ?? state.point.seriesId,
        },
    });
}
