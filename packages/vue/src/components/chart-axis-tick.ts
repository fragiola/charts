import type { ChartTypes, Tick } from "@fragiola/charts";
import {
    type ComputedRef,
    computed,
    type InjectionKey,
    inject,
    provide,
} from "vue";
import type { ChartAxisState } from "../composables/use-chart-axis.ts";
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
import { useAxisInjection } from "./chart-axis.ts";

/** A tick's state. */
export interface ChartAxisTickState<T extends ChartTypes = ChartTypes> {
    readonly tick: Tick;
    readonly axis: ChartAxisState<T>;
}

export interface ChartAxisTickProps extends PrimitiveProps {
    tick: Tick;
}

export interface ChartAxisTickSlots<T extends ChartTypes = ChartTypes>
    extends RenderSlot<ChartAxisTickState<T>> {
    /** the tick's mark and label: `Chart.AxisTickMark`, `Chart.AxisTickLabel`, the app's own */
    default?: SlotFunction<Record<never, never>>;
}

/** The tick of the enclosing `Chart.AxisTick`. */
export const AxisTickKey: InjectionKey<ComputedRef<ChartAxisTickState>> =
    Symbol("ChartAxisTick");

/** @internal The enclosing `Chart.AxisTick`'s state; throws outside one. */
export function useAxisTickInjection(
    part: string,
): ComputedRef<ChartAxisTickState> {
    const tick = inject(AxisTickKey, null);
    if (!tick) throw new Error(`Chart.${part} must be inside <Chart.AxisTick>`);
    return tick;
}

/**
 * `Chart.AxisTick`: a `g` moved to the tick, on the axis' edge (`data-edge` on the axis says
 * which). Draw its mark and text from `0, 0`, or use `Chart.AxisTickMark` and
 * `Chart.AxisTickLabel`, which point away from the plot by themselves.
 */
export const ChartAxisTick: ChartComponent<
    ChartAxisTickProps,
    ChartAxisTickSlots
> = definePrimitive<ChartAxisTickProps, ChartAxisTickSlots>(
    "AxisTick",
    ["tick", "as"],
    (props, { attrs, slots }) => {
        const axis = useAxisInjection("AxisTick");
        const state = computed(
            (): ChartAxisTickState => ({ tick: props.tick, axis: axis.value }),
        );
        provide(AxisTickKey, state);
        return () => {
            const { tick, axis } = state.value;
            const transform =
                axis.dimension === "x"
                    ? `translate(${tick.position} ${axis.edgePosition})`
                    : `translate(${axis.edgePosition} ${tick.position})`;
            return renderElement({
                tag: "g",
                as: props.as,
                attrs,
                render: slots.render,
                state: state.value,
                props: {
                    ...dataAttributes({
                        "charts-part": "axis-tick",
                        "axis-id": axis.axisId,
                        dimension: axis.dimension,
                        value: tick.value,
                    }),
                    transform,
                },
                children: () => slots.default?.({}),
            });
        };
    },
);
