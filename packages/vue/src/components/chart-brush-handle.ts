import {
    brushHandlePlace,
    type ChartBrushRange,
    type ChartTypes,
} from "@fragiola/charts";
import { computed } from "vue";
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
import { sameRange } from "./chart-brush.ts";

/** A brush handle's state. */
export interface ChartBrushHandleState<T extends ChartTypes = ChartTypes> {
    readonly axisId: T["axisId"];
    readonly dimension: "x" | "y";
    /** the end of the range it moves: `start` is the lower value */
    readonly edge: "start" | "end";
    /** that end's value, in the axis' units (a band axis: a band place) */
    readonly value: number;
    /**
     * its pixel along the axis' dimension, where it is drawn: an end outside a zoomed view is
     * drawn at the plot's edge on its side
     */
    readonly position: number;
    /** its end is outside the zoomed view: drawn at the plot's edge (`data-outside`) */
    readonly outside: boolean;
    /** the range it belongs to */
    readonly range: ChartBrushRange<T>;
    /** a brush gesture is under way (this handle's drag, or a brush drag on the plot) */
    readonly brushing: boolean;
}

export interface ChartBrushHandleProps<T extends ChartTypes = ChartTypes>
    extends PrimitiveProps {
    /** the end of the range it moves: `start` is the range's lower value */
    edge: "start" | "end";
    /** the axis whose range it moves (default: the first drawn range's) */
    axisId?: T["axisId"] | undefined;
    /** its thickness along the axis, in pixels, centred on the range's end (default 8) */
    size?: number | undefined;
    /**
     * the app's words for the handle's value (`aria-valuetext`: a formatted date, a category's
     * name), from its state. Without it a screen reader reads `aria-valuenow`, the raw number
     */
    valueText?: ((state: ChartBrushHandleState<T>) => string) | undefined;
}

export type ChartBrushHandleSlots<T extends ChartTypes = ChartTypes> =
    RenderSlot<ChartBrushHandleState<T>>;

/**
 * `Chart.BrushHandle`: a `rect` on one end of the brushed region that drags that end (and,
 * focused, moves it by the arrow keys, a tenth of the plot with Shift, Home and End), through
 * `brush.set`. Rendered while the brush has a range on its axis, after `Chart.Brush`. The two
 * handles are a multi-thumb slider as the APG describes it: each a `role="slider"` tab stop with
 * `aria-orientation`, `aria-valuenow` in the axis' units and `aria-valuemin` / `aria-valuemax`
 * from the axis' whole extent. An end outside a zoomed view is drawn at the plot's edge, with
 * `data-outside`. Its name (`aria-label`) and its `aria-valuetext` (`valueText`) are the app's.
 */
export const ChartBrushHandle: ChartComponent<
    ChartBrushHandleProps,
    ChartBrushHandleSlots
> = definePrimitive<ChartBrushHandleProps, ChartBrushHandleSlots>(
    "BrushHandle",
    ["edge", "axisId", "size", "valueText", "as"],
    (props, { attrs, slots }) => {
        const internal = useChartInternal();
        const view = useChartBrush();
        const range = computed(() =>
            view.value?.ranges.find(
                (entry) =>
                    props.axisId === undefined || entry.axisId === props.axisId,
            ),
        );
        const brushing = useEngineValue(["gesture", "view"], (engine) =>
            engine.is("brushing"),
        );
        const plot = useEngineValue(
            ["view"],
            (engine) => engine.get("view").plot,
        );
        const extent = chartValue(
            internal,
            ["view"],
            ({ engine, model }) => {
                const id = range.value?.axisId;
                return id === undefined
                    ? undefined
                    : (model.get("axis-extent-by", { axisId: id }) ??
                          engine.get("view").axisBy[id]?.domain);
            },
            sameRange,
        );
        const attach = elementRef(
            (element) => {
                const axisId = range.value?.axisId;
                return axisId === undefined
                    ? undefined
                    : internal.current.value.engine.adapter.attachBrushHandle(
                          element,
                          { axisId, edge: props.edge },
                      );
            },
            () => [
                internal.current.value.engine,
                range.value?.axisId,
                props.edge,
            ],
        );
        return () => {
            const drawn = view.value;
            const own = range.value;
            if (!drawn || !own) return null;
            const { edge } = props;
            const place = brushHandlePlace({
                view: drawn,
                range: own,
                edge,
                plot: plot.value,
                size: props.size ?? 8,
                extent: extent.value,
            });
            const { axisId, dimension } = own;
            const { value, position, outside } = place;
            const state: ChartBrushHandleState = {
                axisId,
                dimension,
                edge,
                value,
                position,
                outside,
                range: own,
                brushing: brushing.value,
            };
            return renderElement({
                tag: "rect",
                as: props.as,
                attrs,
                render: slots.render,
                state,
                ref: attach,
                props: {
                    ...dataAttributes({
                        "charts-part": "brush-handle",
                        "axis-id": axisId,
                        dimension,
                        edge,
                        brushing: state.brushing,
                        outside,
                    }),
                    role: "slider",
                    tabindex: 0,
                    "aria-orientation":
                        dimension === "x" ? "horizontal" : "vertical",
                    "aria-valuemin": place.min,
                    "aria-valuemax": place.max,
                    "aria-valuenow": value,
                    ...(props.valueText
                        ? { "aria-valuetext": props.valueText(state) }
                        : {}),
                    x: place.x,
                    y: place.y,
                    width: place.width,
                    height: place.height,
                    "pointer-events": "all",
                },
            });
        };
    },
);
