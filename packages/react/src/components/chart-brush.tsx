import type { Brush, ChartTypes, PlotRect } from "@fragiola/charts";
import type * as React from "react";
import { useEngineValue } from "../hooks/internal.ts";
import {
    type ChartBrushView,
    useChartBrush,
} from "../hooks/use-chart-brush.ts";
import {
    dataAttributes,
    type SvgPartProps,
    useRenderElement,
} from "../utils/use-render.ts";

/** The brush's state. */
export interface ChartBrushState<T extends ChartTypes = ChartTypes> {
    readonly brush: Brush<T>;
    /** the region as drawn: its rectangle and its ranges in pixels */
    readonly view: ChartBrushView<T>;
    readonly plot: PlotRect;
    readonly brushing: boolean;
}

export type ChartBrushProps<T extends ChartTypes = ChartTypes> = SvgPartProps<
    ChartBrushState<T>,
    SVGRectElement,
    "x" | "y" | "width" | "height"
>;

/**
 * `Chart.Brush`: the brushed region's `rect` (a brush drag draws it; `brush.set` sets it). A
 * range on an x axis alone is a band across the plot's height, one on a y axis alone a band
 * across its width, both a rectangle; of several ranges on one dimension the first is drawn. A
 * range on a band axis is drawn too (its units are band places). `data-axis-id` is the first
 * drawn range's axis. It takes no pointer input: `Chart.BrushHandle` does.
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
    const { view, plot, brushing, ...rest } = props;
    return useRenderElement("rect", rest, {
        state: { brush: view.brush, view, plot, brushing },
        props: {
            ...dataAttributes({
                "charts-part": "brush",
                "axis-id": view.ranges[0]?.axisId,
                brushing,
            }),
            x: view.x,
            y: view.y,
            width: view.width,
            height: view.height,
            pointerEvents: "none",
        },
    });
}
