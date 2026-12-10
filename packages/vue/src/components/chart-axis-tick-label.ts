import { tickLabelPlace } from "@fragiola/charts";
import { h, type VNodeChild } from "vue";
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
    type ChartAxisTickState,
    useAxisTickInjection,
} from "./chart-axis-tick.ts";

export interface ChartAxisTickLabelProps extends PrimitiveProps {
    /** its distance from the axis' edge, away from the plot, in pixels (default 8) */
    offset?: number | undefined;
    /** the label as lines, one under the other: a tick's formatted value. Or use the default slot */
    lines?: readonly string[] | undefined;
}

export interface ChartAxisTickLabelSlots
    extends RenderSlot<ChartAxisTickState> {
    /** the app's own label, instead of `lines` */
    default?: SlotFunction<Record<never, never>>;
}

/**
 * `Chart.AxisTickLabel`: a tick's `text`, placed beside the axis' edge away from the plot and
 * anchored on the tick: centred under a bottom axis and over a top one, ending at a start axis
 * and starting at an end one (mirrored in rtl). Inside `Chart.AxisTick`. Its position is the
 * `x` and `y` the `offset` gives; `text-anchor` and `dominant-baseline` are presentation
 * attributes, which any CSS overrides. It renders the `lines` or the slot it is given and no
 * text of its own.
 */
export const ChartAxisTickLabel: ChartComponent<
    ChartAxisTickLabelProps,
    ChartAxisTickLabelSlots
> = definePrimitive<ChartAxisTickLabelProps, ChartAxisTickLabelSlots>(
    "AxisTickLabel",
    ["offset", "lines", "as"],
    (props, { attrs, slots }) => {
        const tick = useAxisTickInjection("AxisTickLabel");
        return () => {
            const state = tick.value;
            const { axis } = state;
            const { lines } = props;
            const place = tickLabelPlace({
                dimension: axis.dimension,
                edge: axis.edge,
                direction: axis.direction,
                offset: props.offset ?? 8,
                lines: lines?.length ?? 1,
            });
            const content = (): VNodeChild =>
                slots.default
                    ? slots.default({})
                    : lines && lines.length > 1
                      ? lines.map((line, index) =>
                            h(
                                "tspan",
                                {
                                    key: index,
                                    "data-charts-part": "axis-tick-label-line",
                                    x: place.x,
                                    dy: `${index === 0 ? place.firstLine : place.lineHeight}em`,
                                },
                                line,
                            ),
                        )
                      : lines?.[0];
            return renderElement({
                tag: "text",
                as: props.as,
                attrs,
                render: slots.render,
                state,
                props: {
                    ...dataAttributes({
                        "charts-part": "axis-tick-label",
                        "axis-id": axis.axisId,
                        dimension: axis.dimension,
                    }),
                    x: place.x,
                    y: place.y,
                    "text-anchor": place.textAnchor,
                    "dominant-baseline": place.dominantBaseline,
                },
                children: content,
            });
        };
    },
);
