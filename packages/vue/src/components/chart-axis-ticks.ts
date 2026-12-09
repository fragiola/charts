import type { AxisView, ChartTypes, Tick } from "@fragiola/charts";
import { computed, h } from "vue";
import { chartValue, useChartInternal } from "../composables/internal.ts";
import type { ChartAxisState } from "../composables/use-chart-axis.ts";
import { MemoCall, memoSlot, type ScopeNames } from "../utils/memo-call.ts";
import {
    type ChartComponent,
    definePrimitive,
    type SlotFunction,
} from "../utils/primitive.ts";
import { useAxisInjection } from "./chart-axis.ts";
import { ChartAxisTick } from "./chart-axis-tick.ts";
import { ChartAxisTickLabel } from "./chart-axis-tick-label.ts";
import { ChartAxisTickMark } from "./chart-axis-tick-mark.ts";

/** What a tick formatter is given beside the axis. */
export interface ChartTickFormatOptions {
    /** a band axis' categories, from its descriptor: a band tick's label is its category */
    readonly categories?: readonly string[];
}

/**
 * Formats an axis' ticks: one entry per tick of `axis.ticks`, in order, each with its label as
 * lines.
 */
export type ChartTickFormatter<T extends ChartTypes = ChartTypes> = (
    axis: AxisView<T>,
    options: ChartTickFormatOptions,
) => readonly { readonly lines: readonly string[] }[];

export interface ChartAxisTicksProps<T extends ChartTypes = ChartTypes> {
    /**
     * the default ticks' labels: a formatter of the axis' values. The main entry formats nothing
     * itself: an app passes its own (`Chart.Root`'s `format` gives the default axis one)
     */
    format?: ChartTickFormatter<T> | undefined;
}

export interface ChartAxisTicksSlots<T extends ChartTypes = ChartTypes> {
    /**
     * called per tick: a `Chart.AxisTick` with the app's mark and text. Without it, every tick is
     * a `Chart.AxisTick` holding a `Chart.AxisTickMark` and, when `format` is given, a
     * `Chart.AxisTickLabel` with its value
     */
    default?: SlotFunction<{ tick: Tick; axis: ChartAxisState<T> }>;
}

const NAMES: ScopeNames = ["tick", "axis"];

/**
 * `Chart.AxisTicks`: an axis' ticks, inside `Chart.Axis` (beside `Chart.AxisLine`). It renders
 * no element of its own: a `Chart.AxisTick` per tick, the app's (the default slot) or the
 * default one.
 */
export const ChartAxisTicks: ChartComponent<
    ChartAxisTicksProps,
    ChartAxisTicksSlots
> = definePrimitive<ChartAxisTicksProps, ChartAxisTicksSlots>(
    "AxisTicks",
    ["format"],
    (props, { slots }) => {
        const internal = useChartInternal();
        const state = useAxisInjection("AxisTicks");
        const render = memoSlot(slots);
        const categories = chartValue(
            internal,
            ["model"],
            (chart) =>
                chart.model.get("axis-by", { id: state.value.axisId })
                    ?.categories,
            Object.is,
        );
        const labels = computed(() => {
            const { format } = props;
            const axis = state.value.axis;
            if (!format) return undefined;
            if (!axis) return [];
            const named = categories.value;
            return format(axis, named ? { categories: named } : {});
        });
        return () => {
            const axis = state.value;
            const call = render();
            if (call) {
                return axis.ticks.map((tick) =>
                    h(MemoCall, {
                        key: tick.value,
                        render: call,
                        names: NAMES,
                        a: tick,
                        b: axis,
                    }),
                );
            }
            const lines = labels.value;
            return axis.ticks.map((tick, index) =>
                h(
                    ChartAxisTick,
                    { key: tick.value, tick },
                    {
                        default: () => [
                            h(ChartAxisTickMark),
                            lines
                                ? h(ChartAxisTickLabel, {
                                      lines: lines[index]?.lines ?? [],
                                  })
                                : null,
                        ],
                    },
                ),
            );
        };
    },
);
