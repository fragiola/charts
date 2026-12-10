import type { ChartAxisState } from "../composables/use-chart-axis.ts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
} from "../utils/primitive.ts";
import {
    dataAttributes,
    type RenderSlot,
    renderElement,
} from "../utils/render.ts";
import { useAxisInjection } from "./chart-axis.ts";

export type ChartAxisLineProps = PrimitiveProps;

export type ChartAxisLineSlots = RenderSlot<ChartAxisState>;

/** `Chart.AxisLine`: the axis' `line` along the plot's edge. */
export const ChartAxisLine: ChartComponent<
    ChartAxisLineProps,
    ChartAxisLineSlots
> = definePrimitive<ChartAxisLineProps, ChartAxisLineSlots>(
    "AxisLine",
    ["as"],
    (props, { attrs, slots }) => {
        const state = useAxisInjection("AxisLine");
        return () => {
            const axis = state.value;
            const { plot, edgePosition: at } = axis;
            const line =
                axis.dimension === "x"
                    ? { x1: plot.x, x2: plot.x + plot.width, y1: at, y2: at }
                    : { x1: at, x2: at, y1: plot.y, y2: plot.y + plot.height };
            return renderElement({
                tag: "line",
                as: props.as,
                attrs,
                render: slots.render,
                state: axis,
                props: {
                    ...dataAttributes({
                        "charts-part": "axis-line",
                        "axis-id": axis.axisId,
                        dimension: axis.dimension,
                    }),
                    ...line,
                },
            });
        };
    },
);
