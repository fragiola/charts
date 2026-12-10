import type { ChartTypes, PointValueField } from "@fragiola/charts";
import type * as React from "react";
import {
    dataAttributes,
    type HtmlPartProps,
    useRenderElement,
} from "../utils/use-render.ts";
import { useTooltipContext } from "./chart-tooltip.tsx";
import {
    type ChartTooltipItemState,
    useTooltipItemContext,
} from "./chart-tooltip-item.tsx";

/** A tooltip value's state: its item's, and the value it shows. */
export interface ChartTooltipValueState<T extends ChartTypes = ChartTypes>
    extends ChartTooltipItemState<T> {
    /** the field it shows (`data-field`); undefined: the point's own value */
    readonly field: PointValueField | undefined;
    readonly value: number;
    /** the axis whose format writes it */
    readonly axisId: T["axisId"] | undefined;
}

export type ChartTooltipValueProps<T extends ChartTypes = ChartTypes> =
    HtmlPartProps<ChartTooltipValueState<T>, HTMLSpanElement> & {
        /**
         * which value: the point's own (default), or a field its series shows beside it (a
         * range's `"base"`, a bubble's `"size"`, a ranked series' `"value"`); a field the point
         * does not have renders nothing
         */
        field?: PointValueField;
        /** the app's text for the value; default: the value as the root's `format` writes it */
        children?: React.ReactNode;
    };

/**
 * `Chart.TooltipValue`: a `span` with one value of the point (`data-charts-part="tooltip-value"`,
 * `data-field` when it is a field), inside `Chart.TooltipItem`. Without children it writes the
 * value with the root's `format` (`Intl`, the app's locale), and nothing without one.
 */
export function ChartTooltipValue<T extends ChartTypes = ChartTypes>(
    props: ChartTooltipValueProps<T>,
): React.ReactElement | null {
    const { field, children, ...rest } =
        props as unknown as ChartTooltipValueProps;
    const { text } = useTooltipContext("TooltipValue");
    const item = useTooltipItemContext("TooltipValue");
    const shown =
        field === undefined
            ? { axisId: item.values.valueAxisId, value: item.values.value }
            : item.values.fields.find((entry) => entry.field === field);
    if (!shown) return null;
    return (
        <Value
            {...rest}
            state={{ ...item, field, value: shown.value, axisId: shown.axisId }}
            text={children ?? text?.(shown.axisId, shown.value)}
        />
    );
}

// a part with no such field renders nothing, and a hook is never skipped
function Value(
    props: HtmlPartProps<ChartTooltipValueState, HTMLSpanElement> & {
        state: ChartTooltipValueState;
        text: React.ReactNode;
    },
): React.ReactElement {
    const { state, text, ...rest } = props;
    return useRenderElement("span", rest, {
        state,
        props: {
            ...dataAttributes({
                "charts-part": "tooltip-value",
                field: state.field,
            }),
            children: text,
        },
    });
}
