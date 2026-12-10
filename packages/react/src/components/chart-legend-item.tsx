import type { ChartTypes } from "@fragiola/charts";
import * as React from "react";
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

/** The series of the enclosing `Chart.LegendItem`. */
const LegendItemContext = React.createContext<ChartLegendItemState | null>(
    null,
);

/** @internal The enclosing `Chart.LegendItem`'s state; throws outside one. */
export function useLegendItemContext(part: string): ChartLegendItemState {
    const item = React.useContext(LegendItemContext);
    if (!item)
        throw new Error(`Chart.${part} must be inside <Chart.LegendItem>`);
    return item;
}

/**
 * `Chart.LegendItem`: a toggle `button` for a series (`aria-pressed` while shown, `data-hidden`
 * while hidden, `data-focused` while the keyboard's focus in the plot is on its series): a click
 * runs `series.toggle`. Its children are the app's: `Chart.LegendMarker` and `Chart.LegendLabel`
 * read its series, or the app's own elements.
 */
export function ChartLegendItem<T extends ChartTypes = ChartTypes>(
    props: ChartLegendItemProps<T>,
): React.ReactElement {
    const { seriesId, children, ...rest } = props;
    const { state, props: own } = useChartLegendItem<T>(seriesId);
    return useRenderElement("button", rest, {
        state,
        props: {
            ...own,
            type: "button",
            children: (
                <LegendItemContext.Provider
                    value={state as unknown as ChartLegendItemState}
                >
                    {children}
                </LegendItemContext.Provider>
            ),
        },
    });
}
