import {
    type Brush,
    brushSlider,
    type ChartBrushView,
    type ChartTypes,
    type PlotRect,
} from "@fragiola/charts";
import {
    chartValue,
    useChartInternal,
    useEngineValue,
} from "../composables/internal.ts";
import { useChartBrush } from "../composables/use-chart-brush.ts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
} from "../utils/primitive.ts";
import {
    dataAttributes,
    elementRef,
    type RenderSlot,
    renderElement,
} from "../utils/render.ts";

/** @internal two axis ranges are the same pair of numbers */
export const sameRange = (
    a: readonly [number, number] | undefined,
    b: readonly [number, number] | undefined,
): boolean =>
    a === b || (a !== undefined && a[0] === b?.[0] && a[1] === b?.[1]);

/** The brush's state. */
export interface ChartBrushState<T extends ChartTypes = ChartTypes> {
    readonly brush: Brush<T>;
    /** the region as drawn: its rectangle and its ranges in pixels */
    readonly view: ChartBrushView<T>;
    readonly plot: PlotRect;
    /** a brush gesture is under way (a drag of the body or of a handle, or a brush drag) */
    readonly brushing: boolean;
}

export interface ChartBrushProps<T extends ChartTypes = ChartTypes>
    extends PrimitiveProps {
    /**
     * the body is a tab stop too: a `role="slider"` whose value is the first drawn range's lower
     * end, moved by the arrow keys (a tenth of the plot with Shift), Home and End. Its name
     * (`aria-label`) is the app's. Default false: the body moves by the pointer only
     */
    focusable?: boolean | undefined;
    /**
     * the app's words for the body's value (`aria-valuetext`, with `focusable`: the range as a
     * sentence), from its state
     */
    valueText?: ((state: ChartBrushState<T>) => string) | undefined;
}

export type ChartBrushSlots<T extends ChartTypes = ChartTypes> = RenderSlot<
    ChartBrushState<T>
>;

/**
 * `Chart.Brush`: the brushed region's `rect` (a brush drag draws it; `brush.set` sets it). A range
 * on an x axis alone is a band across the plot's height, one on a y axis alone a band across its
 * width, both a rectangle; of several ranges on one dimension the first is drawn. The rectangle
 * stays inside the plot. `data-axis-id` is the first drawn range's axis.
 *
 * Its body moves the region: a drag on it moves the drawn ranges as they are, kept inside their
 * axes' whole extent, and a press on it is not the plot's. With `focusable` it is a slider tab
 * stop as well. `Chart.BrushHandle` moves one end.
 */
export const ChartBrush: ChartComponent<ChartBrushProps, ChartBrushSlots> =
    definePrimitive<ChartBrushProps, ChartBrushSlots>(
        "Brush",
        ["focusable", "valueText", "as"],
        (props, { attrs, slots }) => {
            const internal = useChartInternal();
            const view = useChartBrush();
            const plot = useEngineValue(
                ["view"],
                (engine) => engine.get("view").plot,
            );
            const brushing = useEngineValue(["gesture", "view"], (engine) =>
                engine.is("brushing"),
            );
            const axisId = () => view.value?.ranges[0]?.axisId;
            const extent = chartValue(
                internal,
                ["view"],
                ({ engine, model }) => {
                    const id = axisId();
                    return id === undefined
                        ? undefined
                        : (model.get("axis-extent-by", { axisId: id }) ??
                              engine.get("view").axisBy[id]?.domain);
                },
                sameRange,
            );
            const log = useEngineValue(["view"], (engine) => {
                const id = axisId();
                return (
                    id !== undefined &&
                    engine.get("view").axisBy[id]?.scale.kind === "log"
                );
            });
            const attach = elementRef(
                (element) =>
                    internal.current.value.engine.adapter.attachBrushBody(
                        element,
                    ),
                () => [internal.current.value.engine],
            );
            return () => {
                const drawn = view.value;
                if (!drawn) return null;
                const first = drawn.ranges[0];
                const state: ChartBrushState = {
                    brush: drawn.brush,
                    view: drawn,
                    plot: plot.value,
                    brushing: brushing.value,
                };
                const slider =
                    props.focusable && first
                        ? brushSlider(first, extent.value, log.value)
                        : null;
                return renderElement({
                    tag: "rect",
                    as: props.as,
                    attrs,
                    render: slots.render,
                    state,
                    ref: attach,
                    props: {
                        ...dataAttributes({
                            "charts-part": "brush",
                            "axis-id": first?.axisId,
                            brushing: state.brushing,
                        }),
                        ...(slider
                            ? {
                                  role: "slider",
                                  tabindex: 0,
                                  "aria-orientation": slider.orientation,
                                  "aria-valuenow": slider.now,
                                  "aria-valuemin": slider.min,
                                  "aria-valuemax": slider.max,
                                  ...(props.valueText
                                      ? {
                                            "aria-valuetext":
                                                props.valueText(state),
                                        }
                                      : {}),
                              }
                            : {}),
                        x: drawn.x,
                        y: drawn.y,
                        width: drawn.width,
                        height: drawn.height,
                        "pointer-events": "all",
                    },
                });
            };
        },
        { booleans: ["focusable"] },
    );
