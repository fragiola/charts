import type { ChartTypes, Tick } from "@fragiola/charts";
import { h } from "vue";
import {
    type ChartAxisState,
    useChartAxis,
} from "../composables/use-chart-axis.ts";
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

/** A gridline's state. */
export interface ChartGridlineState<T extends ChartTypes = ChartTypes> {
    readonly tick: Tick;
    readonly axis: ChartAxisState<T>;
}

export interface ChartGridlinesProps<T extends ChartTypes = ChartTypes>
    extends PrimitiveProps {
    axisId: T["axisId"];
    /** each gridline's class (a gridline's state is on its `data-*`) */
    lineClass?: unknown;
}

export type ChartGridlinesSlots<T extends ChartTypes = ChartTypes> = RenderSlot<
    ChartAxisState<T>
>;

/**
 * `Chart.Gridlines`: a `line` across the plot at each tick of an axis. The `g` carries
 * `data-axis-id`, `data-dimension` and, while the axis is zoomed, `data-zoomed`.
 */
export const ChartGridlines: ChartComponent<
    ChartGridlinesProps,
    ChartGridlinesSlots
> = definePrimitive<ChartGridlinesProps, ChartGridlinesSlots>(
    "Gridlines",
    ["axisId", "lineClass", "as"],
    (props, { attrs, slots }) => {
        const { state, props: axisProps } = useChartAxis(() => props.axisId);
        return () => {
            const axis = state.value;
            const { plot } = axis;
            // the axis' attributes but its edge: gridlines cross the plot, they are on no edge
            const { "data-edge": _edge, ...own } = axisProps.value;
            return renderElement({
                tag: "g",
                as: props.as,
                attrs,
                render: slots.render,
                state: axis,
                props: { ...own, "data-charts-part": "gridlines" },
                children: () =>
                    axis.ticks.map((tick) =>
                        h("line", {
                            key: tick.value,
                            ...(props.lineClass === undefined
                                ? {}
                                : { class: props.lineClass }),
                            ...dataAttributes({
                                "charts-part": "gridline",
                                dimension: axis.dimension,
                            }),
                            ...(axis.dimension === "x"
                                ? {
                                      x1: tick.position,
                                      x2: tick.position,
                                      y1: plot.y,
                                      y2: plot.y + plot.height,
                                  }
                                : {
                                      x1: plot.x,
                                      x2: plot.x + plot.width,
                                      y1: tick.position,
                                      y2: tick.position,
                                  }),
                        }),
                    ),
            });
        };
    },
);
