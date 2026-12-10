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

export type ChartLegendLabelProps = PrimitiveProps;

export interface ChartLegendLabelSlots<T extends ChartTypes = ChartTypes>
    extends RenderSlot<ChartLegendItemState<T>> {
    /** the series' name, given the item's state; default: its id, the app's own string */
    default?: SlotFunction<ChartLegendItemState<T>>;
}

/**
 * `Chart.LegendLabel`: a `span` with the series' name (`data-charts-part="legend-label"`), inside
 * `Chart.LegendItem`. Without a slot it writes the series' id, the app's own string: give the name
 * in the slot when the id is not it.
 */
export const ChartLegendLabel: ChartComponent<
    ChartLegendLabelProps,
    ChartLegendLabelSlots
> = definePrimitive<ChartLegendLabelProps, ChartLegendLabelSlots>(
    "LegendLabel",
    ["as"],
    (props, { attrs, slots }) => {
        const item = useLegendItemInjection("LegendLabel");
        return () => {
            const state = item.value;
            return renderElement({
                tag: "span",
                as: props.as,
                attrs,
                render: slots.render,
                state,
                props: { "data-charts-part": "legend-label" },
                children: () => slots.default?.(state) ?? state.seriesId,
            });
        };
    },
);
