import type { ChartTypes } from "@fragiola/charts";
import { type ComputedRef, type InjectionKey, inject, provide } from "vue";
import {
    type ChartLegendItemState,
    useChartLegendItem,
} from "../composables/use-chart-legend-item.ts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive.ts";
import { type RenderSlot, renderElement } from "../utils/render.ts";

export interface ChartLegendItemProps<T extends ChartTypes = ChartTypes>
    extends PrimitiveProps {
    seriesId: T["seriesId"];
}

export interface ChartLegendItemSlots<T extends ChartTypes = ChartTypes>
    extends RenderSlot<ChartLegendItemState<T>> {
    /** the app's label (the series' name), given the item's state: no text of the adapter's */
    default?: SlotFunction<ChartLegendItemState<T>>;
}

/** The series of the enclosing `Chart.LegendItem`. */
const LegendItemKey: InjectionKey<ComputedRef<ChartLegendItemState>> =
    Symbol("ChartLegendItem");

/** @internal The enclosing `Chart.LegendItem`'s state; throws outside one. */
export function useLegendItemInjection(
    part: string,
): ComputedRef<ChartLegendItemState> {
    const item = inject(LegendItemKey, null);
    if (!item)
        throw new Error(`Chart.${part} must be inside <Chart.LegendItem>`);
    return item;
}

/**
 * `Chart.LegendItem`: a toggle `button` for a series (`aria-pressed` while shown, `data-hidden`
 * while hidden, `data-focused` while the keyboard's focus in the plot is on its series): a click
 * runs `series.toggle`. Its slot is the app's: `Chart.LegendMarker` and `Chart.LegendLabel` read
 * its series, or the app's own elements.
 */
export const ChartLegendItem: ChartComponent<
    ChartLegendItemProps,
    ChartLegendItemSlots
> = definePrimitive<ChartLegendItemProps, ChartLegendItemSlots>(
    "LegendItem",
    ["seriesId", "as"],
    (props, { attrs, slots }) => {
        const { state, props: own } = useChartLegendItem(() => props.seriesId);
        provide(LegendItemKey, state as ComputedRef<ChartLegendItemState>);
        return () =>
            renderElement({
                tag: "button",
                as: props.as,
                attrs,
                render: slots.render,
                state: state.value,
                props: { ...own.value, type: "button" },
                children: () => slots.default?.(state.value),
            });
    },
);
