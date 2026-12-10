import type { ChartTypes, PointValueField } from "@fragiola/charts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive.ts";
import {
    dataAttributes,
    type RenderSlot,
    renderElement,
} from "../utils/render.ts";
import { useTooltipInjection } from "./chart-tooltip.ts";
import {
    type ChartTooltipItemState,
    useTooltipItemInjection,
} from "./chart-tooltip-item.ts";

/** A tooltip value's state: its item's, and the value it shows. */
export interface ChartTooltipValueState<T extends ChartTypes = ChartTypes>
    extends ChartTooltipItemState<T> {
    /** the field it shows (`data-field`); undefined: the point's own value */
    readonly field: PointValueField | undefined;
    readonly value: number;
    /** the axis whose format writes it */
    readonly axisId: T["axisId"] | undefined;
}

export interface ChartTooltipValueProps extends PrimitiveProps {
    /**
     * which value: the point's own (default), or a field its series shows beside it (a range's
     * `"base"`, a bubble's `"size"`, a ranked series' `"value"`); a field the point does not have
     * renders nothing
     */
    field?: PointValueField | undefined;
}

export interface ChartTooltipValueSlots<T extends ChartTypes = ChartTypes>
    extends RenderSlot<ChartTooltipValueState<T>> {
    /** the app's text for the value, given its state; default: the value as the root's `format` writes it */
    default?: SlotFunction<ChartTooltipValueState<T>>;
}

/**
 * `Chart.TooltipValue`: a `span` with one value of the point (`data-charts-part="tooltip-value"`,
 * `data-field` when it is a field), inside `Chart.TooltipItem`. Without a slot it writes the value
 * with the root's `format` (`Intl`, the app's locale), and nothing without one.
 */
export const ChartTooltipValue: ChartComponent<
    ChartTooltipValueProps,
    ChartTooltipValueSlots
> = definePrimitive<ChartTooltipValueProps, ChartTooltipValueSlots>(
    "TooltipValue",
    ["field", "as"],
    (props, { attrs, slots }) => {
        const tooltip = useTooltipInjection("TooltipValue");
        const item = useTooltipItemInjection("TooltipValue");
        return () => {
            const now = item.value;
            if (!now) return null;
            const { field } = props;
            const shown =
                field === undefined
                    ? {
                          axisId: now.values.valueAxisId,
                          value: now.values.value,
                      }
                    : now.values.fields.find((entry) => entry.field === field);
            if (!shown) return null;
            const state: ChartTooltipValueState = {
                ...now,
                field,
                value: shown.value,
                axisId: shown.axisId,
            };
            const text = tooltip.value?.text;
            const own = slots.default;
            return renderElement({
                tag: "span",
                as: props.as,
                attrs,
                render: slots.render,
                state,
                props: dataAttributes({
                    "charts-part": "tooltip-value",
                    field,
                }),
                children: own
                    ? () => own(state)
                    : text
                      ? () => text(shown.axisId, shown.value)
                      : undefined,
            });
        };
    },
);
