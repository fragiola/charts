import type { AxisEdge, ChartTypes } from "@fragiola/charts";
import {
    type ComputedRef,
    type FunctionalComponent,
    h,
    type InjectionKey,
    inject,
    provide,
    type VNodeChild,
} from "vue";
import {
    type ChartAxisState,
    useChartAxis,
} from "../composables/use-chart-axis.ts";
import { useChartFormat } from "../composables/use-chart-format.ts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive.ts";
import { type RenderSlot, renderElement } from "../utils/render.ts";
import { ChartAxisLine } from "./chart-axis-line.ts";
import { ChartAxisTicks } from "./chart-axis-ticks.ts";

export interface ChartAxisProps<T extends ChartTypes = ChartTypes>
    extends PrimitiveProps {
    axisId: T["axisId"];
    /** the plot edge it is drawn on (default: `bottom` for x, `start` for y) */
    edge?: AxisEdge | undefined;
}

export interface ChartAxisSlots<T extends ChartTypes = ChartTypes>
    extends RenderSlot<ChartAxisState<T>> {
    /**
     * the axis' parts: `Chart.AxisLine`, `Chart.AxisTicks`, the app's own title. Without it: a
     * `Chart.AxisLine` and the default `Chart.AxisTicks`, labelled when `Chart.Root` has a `format`
     */
    default?: SlotFunction<Record<never, never>>;
}

/** The axis of the enclosing `Chart.Axis`. */
export const AxisKey: InjectionKey<ComputedRef<ChartAxisState>> =
    Symbol("ChartAxis");

/** @internal The enclosing `Chart.Axis`' state; throws outside one (a wiring mistake). */
export function useAxisInjection(part: string): ComputedRef<ChartAxisState> {
    const axis = inject(AxisKey, null);
    if (!axis) throw new Error(`Chart.${part} must be inside <Chart.Axis>`);
    return axis;
}

/** The axis' default content: its line and its ticks, formatted with the root's `format`. */
const DefaultAxis: FunctionalComponent = () => {
    const format = useChartFormat();
    return [
        h(ChartAxisLine),
        h(ChartAxisTicks, { format: format.value?.ticks }),
    ];
};

/**
 * `Chart.Axis`: an axis' `g` on a plot edge (`data-axis-id`, `data-dimension`, `data-edge`,
 * `data-zoomed`), around its line and its ticks:
 *
 * ```vue
 * <Chart.Axis axis-id="time">
 *     <Chart.AxisLine />
 *     <Chart.AxisTicks v-slot="{ tick }">...</Chart.AxisTicks>
 * </Chart.Axis>
 * ```
 *
 * With no slot it draws both itself: `<Chart.Axis axis-id="time" />`.
 */
export const ChartAxis: ChartComponent<ChartAxisProps, ChartAxisSlots> =
    definePrimitive<ChartAxisProps, ChartAxisSlots>(
        "Axis",
        ["axisId", "edge", "as"],
        (props, { attrs, slots }) => {
            const { state, props: own } = useChartAxis(
                () => props.axisId,
                () => props.edge,
            );
            provide(AxisKey, state);
            return () =>
                renderElement({
                    tag: "g",
                    as: props.as,
                    attrs,
                    render: slots.render,
                    state: state.value,
                    props: { ...own.value, "data-charts-part": "axis" },
                    children: (): VNodeChild =>
                        slots.default ? slots.default({}) : h(DefaultAxis),
                });
        },
    );
