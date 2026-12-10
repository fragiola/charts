import { type ChartTypes, pointValues } from "@fragiola/charts";
import type * as React from "react";
import { useSeriesOf } from "../hooks/internal.ts";
import { type HtmlPartProps, useRenderElement } from "../utils/use-render.ts";
import { type ChartTooltipState, useTooltipContext } from "./chart-tooltip.tsx";

export type ChartTooltipTitleProps<T extends ChartTypes = ChartTypes> =
    HtmlPartProps<ChartTooltipState<T>, HTMLDivElement> & {
        /**
         * the app's title; default: the place along the axis as the root's `format` writes it
         * (a category, a date, a number), and nothing without one
         */
        children?: React.ReactNode;
    };

/**
 * `Chart.TooltipTitle`: a `div` heading the tooltip's content (`data-charts-part="tooltip-title"`),
 * inside `Chart.Tooltip`. Without children it writes the target's place along the axis its
 * series is laid on, with the root's `format`.
 */
export function ChartTooltipTitle<T extends ChartTypes = ChartTypes>(
    props: ChartTooltipTitleProps<T>,
): React.ReactElement {
    const { children, ...rest } = props as unknown as ChartTooltipTitleProps;
    const { state, text } = useTooltipContext("TooltipTitle");
    const series = useSeriesOf(state.target.seriesId);
    const place = text ? pointValues(state.target, series) : undefined;
    return useRenderElement("div", rest, {
        state,
        props: {
            "data-charts-part": "tooltip-title",
            children:
                children ??
                (place ? text?.(place.alongAxisId, place.along) : null),
        },
    });
}
