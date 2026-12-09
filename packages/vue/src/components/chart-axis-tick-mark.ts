import { axisOutward } from "@fragiola/charts";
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
import {
    type ChartAxisTickState,
    useAxisTickInjection,
} from "./chart-axis-tick.ts";

export interface ChartAxisTickMarkProps extends PrimitiveProps {
    /** how far it reaches away from the plot, in pixels (default 6); negative: into the plot */
    length?: number | undefined;
}

export type ChartAxisTickMarkSlots = RenderSlot<ChartAxisTickState>;

/**
 * `Chart.AxisTickMark`: a tick's `line`, from the axis' edge away from the plot (down on a
 * bottom axis, towards the inline start on a start axis, mirrored in rtl). Inside
 * `Chart.AxisTick`. Unstyled: it has no stroke until the app gives one.
 */
export const ChartAxisTickMark: ChartComponent<
    ChartAxisTickMarkProps,
    ChartAxisTickMarkSlots
> = definePrimitive<ChartAxisTickMarkProps, ChartAxisTickMarkSlots>(
    "AxisTickMark",
    ["length", "as"],
    (props, { attrs, slots }) => {
        const tick = useAxisTickInjection("AxisTickMark");
        return () => {
            const state = tick.value;
            const { axis } = state;
            const length = props.length ?? 6;
            const [x, y] = axisOutward(axis.edge, axis.direction);
            return renderElement({
                tag: "line",
                as: props.as,
                attrs,
                render: slots.render,
                state,
                props: {
                    ...dataAttributes({
                        "charts-part": "axis-tick-mark",
                        "axis-id": axis.axisId,
                        dimension: axis.dimension,
                    }),
                    x1: 0,
                    y1: 0,
                    x2: x * length,
                    y2: y * length,
                },
            });
        };
    },
);
