import type { ChartTypes } from "@fragiola/charts";
import type * as React from "react";
import { type HtmlPartProps, useRenderElement } from "../utils/use-render.ts";
import {
    type ChartTooltipItemState,
    useTooltipItemContext,
} from "./chart-tooltip-item.tsx";

export type ChartTooltipMarkerProps<T extends ChartTypes = ChartTypes> =
    HtmlPartProps<ChartTooltipItemState<T>, HTMLSpanElement, "aria-hidden"> & {
        /** the app's own swatch (an icon); empty by default */
        children?: React.ReactNode;
    };

/**
 * `Chart.TooltipMarker`: a `span` for the series' swatch (`data-charts-part="tooltip-marker"`),
 * hidden from assistive technology, inside `Chart.TooltipItem`. Empty and unstyled: the app
 * draws it, from the item's state or its `data-series-index`.
 */
export function ChartTooltipMarker<T extends ChartTypes = ChartTypes>(
    props: ChartTooltipMarkerProps<T>,
): React.ReactElement {
    const { children, ...rest } = props as unknown as ChartTooltipMarkerProps;
    const state = useTooltipItemContext("TooltipMarker");
    return useRenderElement("span", rest, {
        state,
        props: {
            "data-charts-part": "tooltip-marker",
            "aria-hidden": "true",
            children,
        },
    });
}
