import type { Brush, ChartTypes, PlotRect } from "@fragiola/charts";
import * as React from "react";
import { useChartContext, useEngineValue } from "../hooks/internal.ts";
import {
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

/** The brush's state. */
export interface ChartBrushState<T extends ChartTypes = ChartTypes> {
    readonly brush: Brush<T>;
    /** the region as drawn: its rectangle and its ranges in pixels */
    readonly view: ChartBrushView<T>;
    readonly plot: PlotRect;
    /** a brush gesture is under way (a drag of the body or of a handle, or a brush drag) */
    readonly brushing: boolean;
}

export type ChartBrushProps<T extends ChartTypes = ChartTypes> = SvgPartProps<
    ChartBrushState<T>,
    SVGRectElement,
    "x" | "y" | "width" | "height"
> & {
    /**
     * the body is a tab stop too: a `role="slider"` whose value is the first drawn range's
     * lower end, moved by the arrow keys (a tenth of the plot with Shift), Home and End. Its
     * name (`aria-label`) is the app's. Default false: the body moves by the pointer only
     */
    focusable?: boolean;
    /**
     * the app's words for the body's value (`aria-valuetext`, with `focusable`: the range as a
     * sentence), from its state. Pass a stable function
     */
    valueText?: (state: ChartBrushState<T>) => string;
};

/**
 * `Chart.Brush`: the brushed region's `rect` (a brush drag draws it; `brush.set` sets it). A
 * range on an x axis alone is a band across the plot's height, one on a y axis alone a band
 * across its width, both a rectangle; of several ranges on one dimension the first is drawn. A
 * range on a band axis is drawn too (its units are band places). The rectangle stays inside the
 * plot. `data-axis-id` is the first drawn range's axis.
 *
 * Its body moves the region: a drag on it moves the drawn ranges as they are (whole bands on a
 * band axis), kept inside their axes' whole extent, and a press on it is not the plot's (no pan,
 * no new brush there). With `focusable` it is a slider tab stop as well, whose keys move it the
 * way a handle's do. `Chart.BrushHandle` moves one end.
 */
export function ChartBrush<T extends ChartTypes = ChartTypes>(
    props: ChartBrushProps<T>,
): React.ReactElement | null {
    const view = useChartBrush();
    const plot = useEngineValue(["view"], (engine) => engine.get("view").plot);
    const brushing = useEngineValue(["gesture", "view"], (engine) =>
        engine.is("brushing"),
    );
    if (!view) return null;
    return (
        <BrushElement
            {...(props as unknown as ChartBrushProps)}
            view={view}
            plot={plot}
            brushing={brushing}
        />
    );
}

function BrushElement(
    props: ChartBrushProps & {
        view: ChartBrushView;
        plot: PlotRect;
        brushing: boolean;
    },
) {
    const { view, plot, brushing, focusable, valueText, ...rest } = props;
    const { engine, model } = useChartContext();
    const first = view.ranges[0];
    const axisId = first?.axisId;
    // the first range's axis' whole extent: the slider's ends, as a handle's
    const extent = useEngineValue(
        ["view"],
        (engine) =>
            axisId === undefined
                ? undefined
                : (model.get("axis-extent-by", { axisId }) ??
                  engine.get("view").axisBy[axisId]?.domain),
        sameRange,
    );
    // a log axis' body moves by ratio: the range keeps its ends' ratio, not their difference
    const log = useEngineValue(
        ["view"],
        (engine) =>
            axisId !== undefined &&
            engine.get("view").axisBy[axisId]?.scale.kind === "log",
    );
    const attach = React.useCallback(
        (element: Element | null) =>
            element ? engine.adapter.attachBrushBody(element) : undefined,
        [engine],
    );
    const state: ChartBrushState = { brush: view.brush, view, plot, brushing };
    const slider =
        focusable && first
            ? (() => {
                  const [start, end] = first.range;
                  const low = extent ? Math.min(extent[0], extent[1]) : start;
                  const high = extent ? Math.max(extent[0], extent[1]) : end;
                  // the lower end where the range, as wide as it is, touches the extent's end
                  const last =
                      log && start > 0 && end > 0
                          ? high * (start / end)
                          : high - (end - start);
                  return {
                      role: "slider",
                      tabIndex: 0,
                      "aria-orientation":
                          first.dimension === "x" ? "horizontal" : "vertical",
                      // the lower end's value: from the extent's start to as far as the range fits
                      "aria-valuenow": start,
                      "aria-valuemin": Math.min(low, start),
                      "aria-valuemax": Math.max(last, start),
                      ...(valueText
                          ? { "aria-valuetext": valueText(state) }
                          : {}),
                  } as const;
              })()
            : {};
    return useRenderElement("rect", rest, {
        state,
        ref: attach,
        props: {
            ...dataAttributes({
                "charts-part": "brush",
                "axis-id": axisId,
                brushing,
            }),
            ...slider,
            x: view.x,
            y: view.y,
            width: view.width,
            height: view.height,
            // a transparent body still takes the pointer
            pointerEvents: "all",
        },
    });
}
