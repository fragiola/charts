import { type ChartTypes, pointValues } from "@fragiola/charts";
import { useSeriesOf } from "../composables/internal.ts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive.ts";
import { type RenderSlot, renderElement } from "../utils/render.ts";
import {
    type ChartTooltipState,
    useTooltipInjection,
} from "./chart-tooltip.ts";

export type ChartTooltipTitleProps = PrimitiveProps;

export interface ChartTooltipTitleSlots<T extends ChartTypes = ChartTypes>
    extends RenderSlot<ChartTooltipState<T>> {
    /**
     * the app's title, given the tooltip's state; default: the place along the axis as the
     * root's `format` writes it (a category, a date, a number), and nothing without one
     */
    default?: SlotFunction<ChartTooltipState<T>>;
}

/**
 * `Chart.TooltipTitle`: a `div` heading the tooltip's content (`data-charts-part="tooltip-title"`),
 * inside `Chart.Tooltip`. Without a slot it writes the target's place along the axis its series is
 * laid on, with the root's `format`.
 */
export const ChartTooltipTitle: ChartComponent<
    ChartTooltipTitleProps,
    ChartTooltipTitleSlots
> = definePrimitive<ChartTooltipTitleProps, ChartTooltipTitleSlots>(
    "TooltipTitle",
    ["as"],
    (props, { attrs, slots }) => {
        const tooltip = useTooltipInjection("TooltipTitle");
        const series = useSeriesOf(() => tooltip.value?.state.target.seriesId);
        return () => {
            const now = tooltip.value;
            if (!now) return null;
            const { state, text } = now;
            const own = slots.default;
            const place = text
                ? pointValues(state.target, series.value)
                : undefined;
            return renderElement({
                tag: "div",
                as: props.as,
                attrs,
                render: slots.render,
                state,
                props: { "data-charts-part": "tooltip-title" },
                children: own
                    ? () => own(state)
                    : place && text
                      ? () => text(place.alongAxisId, place.along)
                      : undefined,
            });
        };
    },
);
