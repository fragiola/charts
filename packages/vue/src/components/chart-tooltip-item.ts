import {
    type ChartTypes,
    type HoverTarget,
    type PointValues,
    pointValues,
    type SeriesKind,
} from "@fragiola/charts";
import {
    type ComputedRef,
    computed,
    h,
    type InjectionKey,
    inject,
    provide,
} from "vue";
import { useSeriesOf } from "../composables/internal.ts";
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
import {
    type ChartTooltipState,
    useTooltipInjection,
} from "./chart-tooltip.ts";
import { ChartTooltipLabel } from "./chart-tooltip-label.ts";
import { ChartTooltipMarker } from "./chart-tooltip-marker.ts";
import { ChartTooltipValue } from "./chart-tooltip-value.ts";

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

export interface ChartTooltipItemProps<T extends ChartTypes = ChartTypes>
    extends PrimitiveProps {
    /** the point it is for: one of the tooltip's `state.points` */
    point: HoverTarget<T>;
}

export interface ChartTooltipItemSlots<T extends ChartTypes = ChartTypes>
    extends RenderSlot<ChartTooltipItemState<T>> {
    /**
     * its content, given its state: `Chart.TooltipMarker`, `Chart.TooltipLabel`,
     * `Chart.TooltipValue`, the app's own. Without it: a marker, the series' id, and its values
     * when the root has a `format` (the value, then a `Chart.TooltipValue` per field its series
     * shows)
     */
    default?: SlotFunction<ChartTooltipItemState<T>>;
}

/** The point of the enclosing `Chart.TooltipItem`. */
const TooltipItemKey: InjectionKey<
    ComputedRef<ChartTooltipItemState | undefined>
> = Symbol("ChartTooltipItem");

/** @internal The enclosing `Chart.TooltipItem`'s state; throws outside one. */
export function useTooltipItemInjection(
    part: string,
): ComputedRef<ChartTooltipItemState | undefined> {
    const item = inject(TooltipItemKey, null);
    if (!item)
        throw new Error(`Chart.${part} must be inside <Chart.TooltipItem>`);
    return item;
}

/**
 * `Chart.TooltipItem`: a `div` for one point of a `Chart.Tooltip` (`data-series-id`,
 * `data-series-index`, `data-kind`, and `data-target` on the point the tooltip is anchored on).
 * Inside the tooltip; its marker, label and values are parts that read its point.
 */
export const ChartTooltipItem: ChartComponent<
    ChartTooltipItemProps,
    ChartTooltipItemSlots
> = definePrimitive<ChartTooltipItemProps, ChartTooltipItemSlots>(
    "TooltipItem",
    ["point", "as"],
    (props, { attrs, slots }) => {
        const tooltip = useTooltipInjection("TooltipItem");
        const series = useSeriesOf(() => props.point.seriesId);
        const state = computed((): ChartTooltipItemState | undefined => {
            const now = tooltip.value;
            if (!now) return undefined;
            const { point } = props;
            return {
                point,
                seriesIndex: series.value?.index,
                kind: series.value?.kind,
                target: point.seriesId === now.state.target.seriesId,
                values: pointValues(point, series.value),
                tooltip: now.state,
            };
        });
        provide(TooltipItemKey, state);
        return () => {
            const item = state.value;
            if (!item) return null;
            const written = tooltip.value?.text !== undefined;
            return renderElement({
                tag: "div",
                as: props.as,
                attrs,
                render: slots.render,
                state: item,
                props: dataAttributes({
                    "charts-part": "tooltip-item",
                    "series-id": item.point.seriesId,
                    "series-index": item.seriesIndex,
                    kind: item.kind,
                    target: item.target,
                }),
                children: () =>
                    slots.default
                        ? slots.default(item)
                        : [
                              h(ChartTooltipMarker),
                              h(ChartTooltipLabel),
                              written ? h(ChartTooltipValue) : null,
                              ...(written
                                  ? item.values.fields.map((field) =>
                                        h(ChartTooltipValue, {
                                            key: field.field,
                                            field: field.field,
                                        }),
                                    )
                                  : []),
                          ],
            });
        };
    },
);
