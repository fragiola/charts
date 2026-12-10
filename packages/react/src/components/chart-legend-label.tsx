import type { ChartTypes } from "@fragiola/charts";
import type * as React from "react";
import type { ChartLegendItemState } from "../hooks/use-chart-legend-item.ts";
import { type HtmlPartProps, useRenderElement } from "../utils/use-render.ts";
import { useLegendItemContext } from "./chart-legend-item.tsx";

export type ChartLegendLabelProps<T extends ChartTypes = ChartTypes> =
    HtmlPartProps<ChartLegendItemState<T>, HTMLSpanElement> & {
        /** the series' name; default: its id, the app's own string */
        children?: React.ReactNode;
    };

/**
 * `Chart.LegendLabel`: a `span` with the series' name (`data-charts-part="legend-label"`), inside
 * `Chart.LegendItem`. Without children it writes the series' id, the app's own string: give the
 * name as children when the id is not it.
 */
export function ChartLegendLabel<T extends ChartTypes = ChartTypes>(
    props: ChartLegendLabelProps<T>,
): React.ReactElement {
    const { children, ...rest } = props as unknown as ChartLegendLabelProps;
    const state = useLegendItemContext("LegendLabel");
    return useRenderElement("span", rest, {
        state,
        props: {
            "data-charts-part": "legend-label",
            children: children ?? state.seriesId,
        },
    });
}
