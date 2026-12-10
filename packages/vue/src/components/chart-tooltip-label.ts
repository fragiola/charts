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

export type ChartTooltipLabelProps = PrimitiveProps;

export interface ChartTooltipLabelSlots<T extends ChartTypes = ChartTypes>
    extends RenderSlot<ChartTooltipItemState<T>> {
    /** the series' name, given the item's state; default: its id, the app's own string */
    default?: SlotFunction<ChartTooltipItemState<T>>;
}

/**
 * `Chart.TooltipLabel`: a `span` with the series' name (`data-charts-part="tooltip-label"`),
 * inside `Chart.TooltipItem`. Without a slot it writes the series' id, the app's own string: give
 * the name in the slot when the id is not it.
 */
export const ChartTooltipLabel: ChartComponent<
    ChartTooltipLabelProps,
    ChartTooltipLabelSlots
> = definePrimitive<ChartTooltipLabelProps, ChartTooltipLabelSlots>(
    "TooltipLabel",
    ["as"],
    (props, { attrs, slots }) => {
        const item = useTooltipItemInjection("TooltipLabel");
        return () => {
            const state = item.value;
            if (!state) return null;
            return renderElement({
                tag: "span",
                as: props.as,
                attrs,
                render: slots.render,
                state,
                props: { "data-charts-part": "tooltip-label" },
                children: () => slots.default?.(state) ?? state.point.seriesId,
            });
        };
    },
);
