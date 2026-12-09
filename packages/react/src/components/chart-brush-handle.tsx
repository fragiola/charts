import type { ChartTypes } from "@fragiola/charts";
import * as React from "react";
import { useChartContext, useEngineValue } from "../hooks/internal.ts";
import {
    type ChartBrushRange,
    type ChartBrushView,
    useChartBrush,
} from "../hooks/use-chart-brush.ts";
import {
    dataAttributes,
    type SvgPartProps,
    useRenderElement,
} from "../utils/use-render.ts";

const sameRange = (
    a: readonly [number, number] | undefined,
    b: readonly [number, number] | undefined,
) => a === b || (a !== undefined && a[0] === b?.[0] && a[1] === b?.[1]);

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

export type ChartBrushHandleProps<T extends ChartTypes = ChartTypes> =
    SvgPartProps<
        ChartBrushHandleState<T>,
        SVGRectElement,
        "x" | "y" | "width" | "height"
    > & {
        /** the end of the range it moves: `start` is the range's lower value */
        edge: "start" | "end";
        /** the axis whose range it moves (default: the first drawn range's) */
        axisId?: T["axisId"];
        /** its thickness along the axis, in pixels, centred on the range's end (default 8) */
        size?: number;
        /**
         * the app's words for the handle's value (`aria-valuetext`: a formatted date, a
         * category's name), from its state. Pass a stable function. Without it a screen reader
         * reads `aria-valuenow`, the raw number
         */
        valueText?: (state: ChartBrushHandleState<T>) => string;
    };

/**
 * `Chart.BrushHandle`: a `rect` on one end of the brushed region that drags that end (and,
 * focused, moves it by the arrow keys, a tenth of the plot with Shift, Home and End), through
 * `brush.set`. Rendered while the brush has a range on its axis, after `Chart.Brush`:
 *
 * ```tsx
 * <Chart.Brush />
 * <Chart.BrushHandle edge="start" aria-label="Range start" />
 * <Chart.BrushHandle edge="end" aria-label="Range end" />
 * ```
 *
 * The two are a multi-thumb slider as the APG describes it: each is a `role="slider"` tab stop
 * (`start` before `end`, in the order the app renders them) with `aria-orientation` and
 * `aria-valuenow` in the axis' units, and `aria-valuemin` / `aria-valuemax` from the axis' whole
 * extent, so the value is inside them on a zoomed axis too; its keys move over that whole extent
 * (Home and End are its ends). A handle keeps a keyboard step from the other one (a band on a
 * band axis, where it snaps to the bands' edges). An end outside a zoomed view is drawn at the
 * plot's edge on its side, with `data-outside`, so its tab stop is never off the plot. Its name
 * (`aria-label`) and its `aria-valuetext` (`valueText`: a formatted date) are the app's. Its
 * cursor and look are the app's too (`data-dimension`, `data-edge`).
 */
export function ChartBrushHandle<T extends ChartTypes = ChartTypes>(
    props: ChartBrushHandleProps<T>,
): React.ReactElement | null {
    const { axisId, ...rest } = props as unknown as ChartBrushHandleProps;
    const view = useChartBrush();
    const range = view?.ranges.find(
        (entry) => axisId === undefined || entry.axisId === axisId,
    );
    if (!view || !range) return null;
    return <HandleElement {...rest} view={view} range={range} />;
}

function HandleElement(
    props: Omit<ChartBrushHandleProps, "axisId"> & {
        view: ChartBrushView;
        range: ChartBrushRange;
    },
) {
    const { edge, size = 8, view, range, valueText, ...rest } = props;
    const { engine, model } = useChartContext();
    const brushing = useEngineValue(["gesture", "view"], (engine) =>
        engine.is("brushing"),
    );
    const plot = useEngineValue(["view"], (engine) => engine.get("view").plot);
    // the axis' whole extent, not the zoomed domain: a handle left outside a zoomed view still
    // has its value between the slider's ends (the data's extent moves with the data: "view")
    const extent = useEngineValue(
        ["view"],
        (engine) =>
            model.get("axis-extent-by", { axisId: range.axisId }) ??
            engine.get("view").axisBy[range.axisId]?.domain,
        sameRange,
    );
    const { axisId, dimension } = range;
    const attach = React.useCallback(
        (element: Element | null) =>
            element
                ? engine.adapter.attachBrushHandle(element, { axisId, edge })
                : undefined,
        [engine, axisId, edge],
    );
    const pixel = edge === "start" ? range.start : range.end;
    const value = range.range[edge === "start" ? 0 : 1];
    // an end outside a zoomed view is drawn at the plot's edge: its tab stop stays on the plot
    const low = dimension === "x" ? plot.x : plot.y;
    const high = low + (dimension === "x" ? plot.width : plot.height);
    const position = Math.min(high, Math.max(low, pixel));
    const outside = position !== pixel;
    const rect =
        dimension === "x"
            ? {
                  x: position - size / 2,
                  y: view.y,
                  width: size,
                  height: view.height,
              }
            : {
                  x: view.x,
                  y: position - size / 2,
                  width: view.width,
                  height: size,
              };
    const state: ChartBrushHandleState = {
        axisId,
        dimension,
        edge,
        value,
        position,
        outside,
        range,
        brushing,
    };
    return useRenderElement("rect", rest, {
        state,
        ref: attach,
        props: {
            ...dataAttributes({
                "charts-part": "brush-handle",
                "axis-id": axisId,
                dimension,
                edge,
                brushing,
                outside,
            }),
            role: "slider",
            tabIndex: 0,
            "aria-orientation": dimension === "x" ? "horizontal" : "vertical",
            "aria-valuemin": extent && Math.min(extent[0], value),
            "aria-valuemax": extent && Math.max(extent[1], value),
            "aria-valuenow": value,
            ...(valueText ? { "aria-valuetext": valueText(state) } : {}),
            ...rect,
            // a transparent handle still takes the pointer
            pointerEvents: "all",
        },
    });
}
