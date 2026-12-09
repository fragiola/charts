import type { ChartTypes } from "@fragiola/charts";
import type * as React from "react";
import {
    type ChartLegendItemState,
    useChartLegendItem,
} from "../hooks/use-chart-legend-item.ts";
import { type HtmlPartProps, useRenderElement } from "../utils/use-render.ts";

export type ChartLegendItemProps<T extends ChartTypes = ChartTypes> =
    HtmlPartProps<
        ChartLegendItemState<T>,
        HTMLButtonElement,
        "aria-pressed"
    > & {
        seriesId: T["seriesId"];
        /** the app's label (the series' name): no text of the adapter's */
        children?: React.ReactNode;
    };

/**
 * `Chart.LegendItem`: a toggle `button` for a series (`aria-pressed` while shown, `data-hidden`
 * while hidden, `data-focused` while the keyboard's focus in the plot is on its series): a click
 * runs `series.toggle`.
 */
export function ChartLegendItem<T extends ChartTypes = ChartTypes>(
    props: ChartLegendItemProps<T>,
): React.ReactElement {
    const { seriesId, children, ...rest } = props;
    const { state, props: own } = useChartLegendItem<T>(seriesId);
    return useRenderElement("button", rest, {
        state,
        props: { ...own, type: "button", children },
    });
}
