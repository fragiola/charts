import type { Brush, PlotRect } from "@fragiola/charts";
import type * as React from "react";
import { useChartContext, useEngineValue } from "../hooks/internal.ts";
import {
    dataAttributes,
    type SvgPartProps,
    useRenderElement,
} from "../utils/use-render.ts";

/** The brush's state. */
export interface ChartBrushState {
    readonly brush: Brush;
    readonly plot: PlotRect;
    readonly brushing: boolean;
}

export type ChartBrushProps = SvgPartProps<
    ChartBrushState,
    SVGRectElement,
    "x" | "y" | "width" | "height"
>;

interface BrushRect {
    readonly brush: Brush;
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
}

/**
 * `Chart.Brush`: the brushed region's `rect` (shift-drag draws it). A range on an x axis alone
 * is a band across the plot's height, one on a y axis alone a band across its width, both a
 * rectangle; of several ranges on one dimension the first is drawn. `data-axis-id` is the first
 * range's axis.
 */
export function ChartBrush(props: ChartBrushProps): React.ReactElement | null {
    const { model } = useChartContext();
    // the engine emits "view" after every commit, so the brush is re-read with the view
    const rect = useEngineValue(
        ["view"],
        (engine): BrushRect | null => {
            const view = engine.get("view");
            const brush = model.get("brush");
            if (!brush) return null;
            let { x, y, width, height } = view.plot;
            let drawn = 0;
            const done = { x: false, y: false };
            for (const { axisId, range } of brush.ranges) {
                const axis = view.axisBy[axisId];
                if (!axis || axis.scale.kind === "band" || done[axis.dimension])
                    continue;
                done[axis.dimension] = true;
                drawn += 1;
                const a = axis.scale.map(range[0]);
                const b = axis.scale.map(range[1]);
                if (axis.dimension === "x") {
                    x = Math.min(a, b);
                    width = Math.abs(b - a);
                } else {
                    y = Math.min(a, b);
                    height = Math.abs(b - a);
                }
            }
            return drawn > 0 ? { brush, x, y, width, height } : null;
        },
        sameRect,
    );
    const plot = useEngineValue(["view"], (engine) => engine.get("view").plot);
    const brushing = useEngineValue(["gesture", "view"], (engine) =>
        engine.is("brushing"),
    );
    if (!rect) return null;
    return (
        <BrushElement {...props} rect={rect} plot={plot} brushing={brushing} />
    );
}

function sameRect(a: BrushRect | null, b: BrushRect | null): boolean {
    return (
        a === b ||
        (a !== null &&
            b !== null &&
            a.brush === b.brush &&
            a.x === b.x &&
            a.y === b.y &&
            a.width === b.width &&
            a.height === b.height)
    );
}

function BrushElement(
    props: ChartBrushProps & {
        rect: BrushRect;
        plot: PlotRect;
        brushing: boolean;
    },
) {
    const { rect, plot, brushing, ...rest } = props;
    return useRenderElement("rect", rest, {
        state: { brush: rect.brush, plot, brushing },
        props: {
            ...dataAttributes({
                "charts-part": "brush",
                "axis-id": rect.brush.ranges[0]?.axisId,
                brushing,
            }),
            x: rect.x,
            y: rect.y,
            width: rect.width,
            height: rect.height,
            pointerEvents: "none",
        },
    });
}
