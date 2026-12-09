import type { ChartTypes, FocusTarget, PlotRect } from "@fragiola/charts";
import type * as React from "react";
import { useEngineValue, useSeriesOf } from "../hooks/internal.ts";
import {
    dataAttributes,
    type SvgPartProps,
    useRenderElement,
} from "../utils/use-render.ts";

/** The focus indicator's state: the focused point and the plot. */
export interface ChartFocusIndicatorState<T extends ChartTypes = ChartTypes> {
    readonly target: FocusTarget<T>;
    /** its series' place among the document's series, from 1 (`data-series-index`) */
    readonly seriesIndex: number;
    readonly plot: PlotRect;
}

export type ChartFocusIndicatorProps<T extends ChartTypes = ChartTypes> =
    SvgPartProps<ChartFocusIndicatorState<T>, SVGCircleElement, "cx" | "cy">;

/**
 * `Chart.FocusIndicator`: a `circle` on the keyboard's focused point, rendered while the plot has
 * the keyboard focus (`:focus-visible`) and the point is in view. Inside `Chart.Plot`, over the
 * marks (SVG or canvas); its look is the app's
 * (`className`; its radius is the `r` attribute, 5 until the app's prop or CSS `r`).
 */
export function ChartFocusIndicator<T extends ChartTypes = ChartTypes>(
    props: ChartFocusIndicatorProps<T>,
): React.ReactElement | null {
    const visible = useEngineValue(["focus"], (engine) =>
        engine.is("focus-visible"),
    );
    const target = useEngineValue(["view", "focus"], (engine) =>
        engine.get("focused-point"),
    );
    if (!visible || !target?.inPlot) return null;
    return (
        <FocusCircle
            {...(props as unknown as ChartFocusIndicatorProps)}
            focus={target}
        />
    );
}

function FocusCircle(props: ChartFocusIndicatorProps & { focus: FocusTarget }) {
    const { focus: target, ...rest } = props;
    const plot = useEngineValue(["view"], (engine) => engine.get("view").plot);
    const series = useSeriesOf(target.seriesId);
    return useRenderElement("circle", rest, {
        state: { target, seriesIndex: series?.index ?? 0, plot },
        props: {
            ...dataAttributes({
                "charts-part": "focus-indicator",
                focused: true,
                "series-id": target.seriesId,
                "series-index": series?.index,
                index: target.index,
            }),
            cx: target.px,
            cy: target.py,
            r: 5,
            pointerEvents: "none",
        },
    });
}
