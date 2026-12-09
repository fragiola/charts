import type { PlotRect } from "@fragiola/charts";
import { useEngineValue } from "../composables/internal.ts";
import { useChartEmpty } from "../composables/use-chart-empty.ts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive.ts";
import { px, type RenderSlot, renderElement } from "../utils/render.ts";

/** The empty state's state: the plot it covers. */
export interface ChartEmptyState {
    readonly plot: PlotRect;
}

export type ChartEmptyProps = PrimitiveProps;

export interface ChartEmptySlots extends RenderSlot<ChartEmptyState> {
    /** what the chart shows while it has no data: the app's message and actions */
    default?: SlotFunction<ChartEmptyState>;
}

/**
 * `Chart.Empty`: the app's slot while the chart has no data (no series of the document has a point
 * in the data store), in a `div` over the plot area; nothing is rendered while there is data. It
 * has no text, no role and no name of its own. A sibling of `Chart.Plot`, inside `Chart.Root`.
 */
export const ChartEmpty: ChartComponent<ChartEmptyProps, ChartEmptySlots> =
    definePrimitive<ChartEmptyProps, ChartEmptySlots>(
        "Empty",
        ["as"],
        (props, { attrs, slots }) => {
            const empty = useChartEmpty();
            const plot = useEngineValue(
                ["view"],
                (engine) => engine.get("view").plot,
            );
            return () => {
                if (!empty.value) return null;
                const state: ChartEmptyState = { plot: plot.value };
                const { x, y, width, height } = plot.value;
                return renderElement({
                    tag: "div",
                    as: props.as,
                    attrs,
                    render: slots.render,
                    state,
                    props: { "data-charts-part": "empty" },
                    style: {
                        position: "absolute",
                        left: px(x),
                        top: px(y),
                        width: px(Math.max(0, width)),
                        height: px(Math.max(0, height)),
                    },
                    children: () => slots.default?.(state),
                });
            };
        },
    );
