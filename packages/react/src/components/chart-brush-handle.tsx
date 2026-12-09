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

/** A brush handle's state. */
export interface ChartBrushHandleState<T extends ChartTypes = ChartTypes> {
    readonly axisId: T["axisId"];
    readonly dimension: "x" | "y";
    /** the end of the range it moves: `start` is the lower value */
    readonly edge: "start" | "end";
    /** that end's value, in the axis' units (a band axis: a band place) */
    readonly value: number;
    /** its pixel along the axis' dimension */
    readonly position: number;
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
 * It is a slider (`role="slider"`, `aria-orientation`, `aria-valuemin`, `aria-valuemax`,
 * `aria-valuenow` in the axis' units) and a tab stop; its name (`aria-label`) and its
 * `aria-valuetext` (a formatted date) are the app's. Its cursor and look are the app's too
 * (`data-dimension`, `data-edge`).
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
    const { edge, size = 8, view, range, ...rest } = props;
    const { engine } = useChartContext();
    const brushing = useEngineValue(["gesture", "view"], (engine) =>
        engine.is("brushing"),
    );
    const domain = useEngineValue(
        ["view"],
        (engine) => engine.get("view").axisBy[range.axisId]?.domain,
    );
    const { axisId, dimension } = range;
    const attach = React.useCallback(
        (element: Element | null) =>
            element
                ? engine.adapter.attachBrushHandle(element, { axisId, edge })
                : undefined,
        [engine, axisId, edge],
    );
    const position = edge === "start" ? range.start : range.end;
    const value = range.range[edge === "start" ? 0 : 1];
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
    return useRenderElement("rect", rest, {
        state: { axisId, dimension, edge, value, position, range, brushing },
        ref: attach,
        props: {
            ...dataAttributes({
                "charts-part": "brush-handle",
                "axis-id": axisId,
                dimension,
                edge,
                brushing,
            }),
            role: "slider",
            tabIndex: 0,
            "aria-orientation": dimension === "x" ? "horizontal" : "vertical",
            "aria-valuemin": domain?.[0],
            "aria-valuemax": domain?.[1],
            "aria-valuenow": value,
            ...rect,
            // a transparent handle still takes the pointer
            pointerEvents: "all",
        },
    });
}
