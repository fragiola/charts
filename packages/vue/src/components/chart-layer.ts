import { h, provide, useId } from "vue";
import { PlotClipKey } from "../composables/internal.ts";
import {
    type ChartGesture,
    useChartGesture,
} from "../composables/use-chart-gesture.ts";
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
import { PlotClip } from "./plot-clip.ts";

/** A layer's state: the gesture under way. */
export type ChartLayerState = ChartGesture;

export type ChartLayerProps = PrimitiveProps;

export interface ChartLayerSlots extends RenderSlot<ChartLayerState> {
    /** the SVG parts drawn under a canvas (gridlines, bands) */
    default?: SlotFunction<Record<never, never>>;
}

/**
 * `Chart.Layer`: an `svg` over the whole root, like `Chart.Plot`, that takes no pointer input
 * (`pointer-events: none`), for the SVG parts that go *under* a canvas. The layers stack in
 * document order: a `Chart.Layer`, then a canvas, then `Chart.Plot` on top.
 */
export const ChartLayer: ChartComponent<ChartLayerProps, ChartLayerSlots> =
    definePrimitive<ChartLayerProps, ChartLayerSlots>(
        "Layer",
        ["as"],
        (props, { attrs, slots }) => {
            const clipId = useId();
            provide(PlotClipKey, clipId);
            const gesture = useChartGesture();
            return () =>
                renderElement({
                    tag: "svg",
                    as: props.as,
                    attrs,
                    render: slots.render,
                    state: gesture.value,
                    props: {
                        ...dataAttributes({ "charts-part": "layer" }),
                        "aria-hidden": "true",
                    },
                    style: {
                        position: "absolute",
                        inset: "0",
                        width: "100%",
                        height: "100%",
                        overflow: "hidden",
                        pointerEvents: "none",
                    },
                    children: () => [
                        h(PlotClip, { id: clipId }),
                        slots.default?.({}),
                    ],
                });
        },
    );
