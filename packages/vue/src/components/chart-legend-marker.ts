import type { ChartTypes } from "@fragiola/charts";
import type { ChartLegendItemState } from "../composables/use-chart-legend-item.ts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive.ts";
import { type RenderSlot, renderElement } from "../utils/render.ts";
import { useLegendItemInjection } from "./chart-legend-item.ts";

export type ChartLegendMarkerProps = PrimitiveProps;

export interface ChartLegendMarkerSlots<T extends ChartTypes = ChartTypes>
    extends RenderSlot<ChartLegendItemState<T>> {
    /** the app's own swatch (an icon), given the item's state; empty by default */
    default?: SlotFunction<ChartLegendItemState<T>>;
}

/**
 * `Chart.LegendMarker`: a `span` for the series' swatch (`data-charts-part="legend-marker"`),
 * hidden from assistive technology, inside `Chart.LegendItem`. Empty and unstyled: the app draws
 * it, from the item's state or its `data-series-index`.
 */
export const ChartLegendMarker: ChartComponent<
    ChartLegendMarkerProps,
    ChartLegendMarkerSlots
> = definePrimitive<ChartLegendMarkerProps, ChartLegendMarkerSlots>(
    "LegendMarker",
    ["as"],
    (props, { attrs, slots }) => {
        const item = useLegendItemInjection("LegendMarker");
        return () => {
            const state = item.value;
            const own = slots.default;
            return renderElement({
                tag: "span",
                as: props.as,
                attrs,
                render: slots.render,
                state,
                props: {
                    "data-charts-part": "legend-marker",
                    "aria-hidden": "true",
                },
                children: own ? () => own(state) : undefined,
            });
        };
    },
);
