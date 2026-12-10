import type { ChartTypes } from "@fragiola/charts";
import type * as React from "react";
import type { ChartLegendItemState } from "../hooks/use-chart-legend-item.ts";
import { type HtmlPartProps, useRenderElement } from "../utils/use-render.ts";
import { useLegendItemContext } from "./chart-legend-item.tsx";

export type ChartLegendMarkerProps<T extends ChartTypes = ChartTypes> =
    HtmlPartProps<ChartLegendItemState<T>, HTMLSpanElement, "aria-hidden"> & {
        /** the app's own swatch (an icon); empty by default */
        children?: React.ReactNode;
    };

/**
 * `Chart.LegendMarker`: a `span` for the series' swatch (`data-charts-part="legend-marker"`),
 * hidden from assistive technology, inside `Chart.LegendItem`. Empty and unstyled: the app draws
 * it, from the item's state or its `data-series-index`.
 */
export function ChartLegendMarker<T extends ChartTypes = ChartTypes>(
    props: ChartLegendMarkerProps<T>,
): React.ReactElement {
    const { children, ...rest } = props as unknown as ChartLegendMarkerProps;
    const state = useLegendItemContext("LegendMarker");
    return useRenderElement("span", rest, {
        state,
        props: {
            "data-charts-part": "legend-marker",
            "aria-hidden": "true",
            children,
        },
    });
}
