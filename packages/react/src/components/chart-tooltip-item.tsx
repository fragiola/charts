import {
    type ChartTypes,
    type HoverTarget,
    type PointValues,
    pointValues,
    type SeriesKind,
} from "@fragiola/charts";
import * as React from "react";
import { useSeriesOf } from "../hooks/internal.ts";
import {
    dataAttributes,
    type HtmlPartProps,
    useRenderElement,
} from "../utils/use-render.ts";
import { type ChartTooltipState, useTooltipContext } from "./chart-tooltip.tsx";
import { ChartTooltipLabel } from "./chart-tooltip-label.tsx";
import { ChartTooltipMarker } from "./chart-tooltip-marker.tsx";
import { ChartTooltipValue } from "./chart-tooltip-value.tsx";

/** A tooltip item's state: its point, its series and the values its series shows. */
export interface ChartTooltipItemState<T extends ChartTypes = ChartTypes> {
    readonly point: HoverTarget<T>;
    /** its series' place among the document's series, from 1 (`data-series-index`) */
    readonly seriesIndex: number | undefined;
    /** what its series draws (`data-kind`) */
    readonly kind: SeriesKind | undefined;
    /** the point is the tooltip's target, the one it is anchored on (`data-target`) */
    readonly target: boolean;
    /** its place, its value and the other values its series draws (`pointValues`) */
    readonly values: PointValues<T>;
    readonly tooltip: ChartTooltipState<T>;
}

export type ChartTooltipItemProps<T extends ChartTypes = ChartTypes> =
    HtmlPartProps<ChartTooltipItemState<T>, HTMLDivElement> & {
        /** the point it is for: one of the tooltip's `state.points` */
        point: HoverTarget<T>;
        /**
         * its content: `Chart.TooltipMarker`, `Chart.TooltipLabel`, `Chart.TooltipValue`, the
         * app's own. Without children: a marker, the series' id, and its values when the root
         * has a `format` (the value, then a `Chart.TooltipValue` per field its series shows)
         */
        children?: React.ReactNode;
    };

/** The point of the enclosing `Chart.TooltipItem`. */
const TooltipItemContext = React.createContext<ChartTooltipItemState | null>(
    null,
);

/** @internal The enclosing `Chart.TooltipItem`'s state; throws outside one. */
export function useTooltipItemContext(part: string): ChartTooltipItemState {
    const item = React.useContext(TooltipItemContext);
    if (!item)
        throw new Error(`Chart.${part} must be inside <Chart.TooltipItem>`);
    return item;
}

/**
 * `Chart.TooltipItem`: a `div` for one point of a `Chart.Tooltip` (`data-series-id`,
 * `data-series-index`, `data-kind`, and `data-target` on the point the tooltip is anchored on).
 * Inside the tooltip; its marker, label and values are parts that read its point.
 */
export function ChartTooltipItem<T extends ChartTypes = ChartTypes>(
    props: ChartTooltipItemProps<T>,
): React.ReactElement {
    const { point, children, ...rest } =
        props as unknown as ChartTooltipItemProps;
    const { state: tooltip, text } = useTooltipContext("TooltipItem");
    const series = useSeriesOf(point.seriesId);
    const state = React.useMemo(
        (): ChartTooltipItemState => ({
            point,
            seriesIndex: series?.index,
            kind: series?.kind,
            target: point.seriesId === tooltip.target.seriesId,
            values: pointValues(point, series),
            tooltip,
        }),
        [point, series, tooltip],
    );
    return useRenderElement("div", rest, {
        state,
        props: {
            ...dataAttributes({
                "charts-part": "tooltip-item",
                "series-id": point.seriesId,
                "series-index": state.seriesIndex,
                kind: state.kind,
                target: state.target,
            }),
            children: (
                <TooltipItemContext.Provider value={state}>
                    {children ?? (
                        <>
                            <ChartTooltipMarker />
                            <ChartTooltipLabel />
                            {text ? (
                                <>
                                    <ChartTooltipValue />
                                    {state.values.fields.map((field) => (
                                        <ChartTooltipValue
                                            key={field.field}
                                            field={field.field}
                                        />
                                    ))}
                                </>
                            ) : null}
                        </>
                    )}
                </TooltipItemContext.Provider>
            ),
        },
    });
}
