import type { ChartTypes, SeriesDescriptor } from "@fragiola/charts";
import { computed, h } from "vue";
import { useModelValue } from "../composables/internal.ts";
import { MemoCall, memoSlot, type ScopeNames } from "../utils/memo-call.ts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive.ts";
import { type RenderSlot, renderElement } from "../utils/render.ts";
import { ChartLegendItem } from "./chart-legend-item.ts";

/** The legend's state. */
export interface ChartLegendState<T extends ChartTypes = ChartTypes> {
    /** the series as the legend lists them */
    readonly series: readonly SeriesDescriptor<T>[];
}

export interface ChartLegendProps extends PrimitiveProps {
    /** the last series first: a column legend then reads like a stack, whose last series is on top */
    reversed?: boolean | undefined;
}

export interface ChartLegendSlots<T extends ChartTypes = ChartTypes>
    extends RenderSlot<ChartLegendState<T>> {
    /**
     * called per series, shown or hidden (put a `Chart.LegendItem` in it). Without it, each series
     * is a `Chart.LegendItem` holding a marker (`data-charts-part="legend-marker"`, hidden from
     * assistive technology) and the series' id, the app's own string: name the series in the slot
     * when its id is not its name
     */
    default?: SlotFunction<{ series: SeriesDescriptor<T> }>;
}

const NAMES: ScopeNames = ["series"];

/** A series' toggle with a marker and its id. */
const defaultItem = (scope: { series: SeriesDescriptor }) =>
    h(
        ChartLegendItem,
        { seriesId: scope.series.id },
        {
            default: () => [
                h("span", {
                    "data-charts-part": "legend-marker",
                    "aria-hidden": "true",
                }),
                h(
                    "span",
                    { "data-charts-part": "legend-label" },
                    scope.series.id,
                ),
            ],
        },
    );

/**
 * `Chart.Legend`: a `div` (`role="group"`, named by the app's `aria-label`; pass another `role` to
 * change it) with an entry per series of the document, in the document's order (`reversed`: the
 * other way). A stack's series are entries like any other: each item says its stack
 * (`data-stack`) and its kind (`data-kind`). Its items are tab stops in the order it lists them.
 */
export const ChartLegend: ChartComponent<ChartLegendProps, ChartLegendSlots> =
    definePrimitive<ChartLegendProps, ChartLegendSlots>(
        "Legend",
        ["reversed", "as"],
        (props, { attrs, slots }) => {
            const all = useModelValue((state) => state.series);
            const series = computed(() =>
                props.reversed ? [...all.value].reverse() : all.value,
            );
            const render = memoSlot(slots);
            return () => {
                const call = render() ?? defaultItem;
                return renderElement({
                    tag: "div",
                    as: props.as,
                    attrs,
                    render: slots.render,
                    state: { series: series.value },
                    props: {
                        ...(props.reversed ? { "data-reversed": "" } : {}),
                        "data-charts-part": "legend",
                        role: "group",
                    },
                    children: () =>
                        series.value.map((descriptor) =>
                            h(MemoCall, {
                                key: descriptor.id,
                                render: call,
                                names: NAMES,
                                a: descriptor,
                            }),
                        ),
                });
            };
        },
        { booleans: ["reversed"] },
    );
