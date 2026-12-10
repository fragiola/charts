import type {
    ChartTypes,
    FocusTarget,
    PlotRect,
    SeriesFocusTarget,
} from "@fragiola/charts";
import type * as React from "react";
import { useEngineValue, useSeriesOf } from "../hooks/internal.ts";
import {
    dataAttributes,
    type SvgPartProps,
    useRenderElement,
} from "../utils/use-render.ts";

/**
 * The focus indicator's state: what is focused (a point, or a series: `level`) and the plot.
 * On a point `target` is the point and its pixels; on a series it is the series and the box its
 * data takes in the plot.
 */
export type ChartFocusIndicatorState<T extends ChartTypes = ChartTypes> = {
    /** the focused series' place among the document's series, from 1 (`data-series-index`) */
    readonly seriesIndex: number;
    readonly plot: PlotRect;
} & (
    | { readonly level: "point"; readonly target: FocusTarget<T> }
    | { readonly level: "series"; readonly target: SeriesFocusTarget<T> }
);

export type ChartFocusIndicatorProps<T extends ChartTypes = ChartTypes> =
    SvgPartProps<
        ChartFocusIndicatorState<T>,
        SVGCircleElement | SVGRectElement,
        "cx" | "cy" | "x" | "y" | "width" | "height"
    >;

/**
 * `Chart.FocusIndicator`: the keyboard's focus inside the plot, rendered while the plot has the
 * keyboard focus (`:focus-visible`). On a point it is a `circle` on the point, while the point
 * is in view; on a series it is a `rect` around the box the series' data takes in the plot.
 * `data-level` says which (`point`, `series`), with `data-series-id`, `data-series-index` and,
 * for a point, `data-index`. Inside `Chart.Plot`, over the marks (SVG, canvas or WebGL alike);
 * its look is the app's (`className`; a circle's radius is the `r` attribute, 5, or a focused
 * bubble's own radius, until the app's prop or CSS `r`).
 */
export function ChartFocusIndicator<T extends ChartTypes = ChartTypes>(
    props: ChartFocusIndicatorProps<T>,
): React.ReactElement | null {
    const visible = useEngineValue(["focus"], (engine) =>
        engine.is("focus-visible"),
    );
    const point = useEngineValue(["view", "focus"], (engine) =>
        engine.get("focused-point"),
    );
    const series = useEngineValue(["view", "focus"], (engine) =>
        engine.get("focused-series"),
    );
    if (!visible) return null;
    const rest = props as unknown as ChartFocusIndicatorProps;
    if (point?.inPlot) return <FocusMark {...rest} point={point} />;
    if (series) return <FocusMark {...rest} series={series} />;
    return null;
}

function FocusMark(
    props: ChartFocusIndicatorProps & {
        point?: FocusTarget;
        series?: SeriesFocusTarget;
    },
) {
    const { point, series, ...rest } = props;
    const plot = useEngineValue(["view"], (engine) => engine.get("view").plot);
    const target = (point ?? series) as FocusTarget | SeriesFocusTarget;
    const seriesIndex = useSeriesOf(target.seriesId)?.index ?? 0;
    const shared = {
        "charts-part": "focus-indicator",
        level: point ? "point" : "series",
        "series-id": target.seriesId,
        "series-index": seriesIndex || undefined,
    };
    const state = (
        point
            ? { level: "point", target: point, seriesIndex, plot }
            : { level: "series", target: series, seriesIndex, plot }
    ) as ChartFocusIndicatorState;
    return useRenderElement(point ? "circle" : "rect", rest, {
        state,
        props: point
            ? {
                  ...dataAttributes({ ...shared, index: point.index }),
                  cx: point.px,
                  cy: point.py,
                  r: point.r ?? 5,
                  pointerEvents: "none",
              }
            : {
                  ...dataAttributes(shared),
                  x: series?.x,
                  y: series?.y,
                  width: series?.width,
                  height: series?.height,
                  pointerEvents: "none",
              },
    });
}
