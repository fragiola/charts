import type { FocusLevel } from "@fragiola/charts";
import { h, provide, useId } from "vue";
import {
    PlotClipKey,
    useChartInternal,
    useEngineValue,
    useModelValue,
} from "../composables/internal.ts";
import { useChartGesture } from "../composables/use-chart-gesture.ts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
    type SlotFunction,
} from "../utils/primitive.ts";
import {
    dataAttributes,
    elementRef,
    type RenderSlot,
    renderElement,
} from "../utils/render.ts";
import { PlotClip } from "./plot-clip.ts";

/** The plot's state. */
export interface ChartPlotState {
    readonly zoomed: boolean;
    readonly panning: boolean;
    readonly brushing: boolean;
    readonly zooming: boolean;
    readonly hovering: boolean;
    /** the plot has the DOM focus */
    readonly focused: boolean;
    /** it has it from the keyboard (`:focus-visible`, or a key pressed after a click) */
    readonly focusVisible: boolean;
    /** how deep the keyboard's focus is inside the plot (`data-focus-level`) */
    readonly focusLevel: FocusLevel;
}

export type ChartPlotProps = PrimitiveProps;

export interface ChartPlotSlots extends RenderSlot<ChartPlotState> {
    /** the SVG parts of the chart, and any SVG of the app's */
    default?: SlotFunction<Record<never, never>>;
}

/**
 * `Chart.Plot`: the `svg` the chart draws in, over the whole root. The engine measures it and
 * listens to its gestures and keys. It is the chart's one tab stop: `tabindex="0"` and
 * `role="group"` by default; its accessible name (`aria-label`) and `aria-roledescription` are
 * the app's text. The keyboard's focus among the series and points is model state
 * (`data-focus-level`), shown by `Chart.FocusIndicator` and said by `Chart.LiveRegion`.
 */
export const ChartPlot: ChartComponent<ChartPlotProps, ChartPlotSlots> =
    definePrimitive<ChartPlotProps, ChartPlotSlots>(
        "Plot",
        ["as"],
        (props, { attrs, slots }) => {
            const internal = useChartInternal();
            const clipId = useId();
            provide(PlotClipKey, clipId);
            const attach = elementRef(
                (element) =>
                    internal.current.value.engine.adapter.attach(element),
                () => [internal.current.value.engine],
            );
            const zoomed = useModelValue(
                (state) => Object.keys(state.viewport).length > 0,
            );
            const hovering = useEngineValue(["hover"], (engine) =>
                engine.is("hovering"),
            );
            const focused = useEngineValue(["focus"], (engine) =>
                engine.is("focused"),
            );
            const focusVisible = useEngineValue(["focus"], (engine) =>
                engine.is("focus-visible"),
            );
            const focusLevel = useModelValue(
                (state): FocusLevel =>
                    state.focusedPoint
                        ? "point"
                        : state.focusedSeriesId !== undefined
                          ? "series"
                          : "chart",
            );
            const gesture = useChartGesture();
            return () => {
                const state: ChartPlotState = {
                    zoomed: zoomed.value,
                    hovering: hovering.value,
                    focused: focused.value,
                    focusVisible: focusVisible.value,
                    focusLevel: focusLevel.value,
                    ...gesture.value,
                };
                // read so that the element is attached again to a new engine
                internal.current.value.engine;
                return renderElement({
                    tag: "svg",
                    as: props.as,
                    attrs,
                    render: slots.render,
                    state,
                    ref: attach,
                    props: {
                        ...dataAttributes({
                            "charts-part": "plot",
                            zoomed: state.zoomed,
                            hovering: state.hovering,
                            focused: state.focused,
                            "focus-visible": state.focusVisible,
                            "focus-level": state.focusLevel,
                            panning: state.panning,
                            brushing: state.brushing,
                            zooming: state.zooming,
                        }),
                        tabindex: 0,
                        role: "group",
                    },
                    style: {
                        position: "absolute",
                        inset: "0",
                        width: "100%",
                        height: "100%",
                        overflow: "hidden",
                    },
                    children: () => [
                        h(PlotClip, { id: clipId }),
                        slots.default?.({}),
                    ],
                });
            };
        },
    );
