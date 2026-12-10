import type { ChartTypes } from "@fragiola/charts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive.ts";
import { type RenderSlot, renderElement } from "../utils/render.ts";
import {
    type ChartTooltipItemState,
    useTooltipItemInjection,
} from "./chart-tooltip-item.ts";

export type ChartTooltipMarkerProps = PrimitiveProps;

export interface ChartTooltipMarkerSlots<T extends ChartTypes = ChartTypes>
    extends RenderSlot<ChartTooltipItemState<T>> {
    /** the app's own swatch (an icon), given the item's state; empty by default */
    default?: SlotFunction<ChartTooltipItemState<T>>;
}

/**
 * `Chart.TooltipMarker`: a `span` for the series' swatch (`data-charts-part="tooltip-marker"`),
 * hidden from assistive technology, inside `Chart.TooltipItem`. Empty and unstyled: the app draws
 * it, from the item's state or its `data-series-index`.
 */
export const ChartTooltipMarker: ChartComponent<
    ChartTooltipMarkerProps,
    ChartTooltipMarkerSlots
> = definePrimitive<ChartTooltipMarkerProps, ChartTooltipMarkerSlots>(
    "TooltipMarker",
    ["as"],
    (props, { attrs, slots }) => {
        const item = useTooltipItemInjection("TooltipMarker");
        return () => {
            const state = item.value;
            if (!state) return null;
            const own = slots.default;
            return renderElement({
                tag: "span",
                as: props.as,
                attrs,
                render: slots.render,
                state,
                props: {
                    "data-charts-part": "tooltip-marker",
                    "aria-hidden": "true",
                },
                children: own ? () => own(state) : undefined,
            });
        };
    },
);
