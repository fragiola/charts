import type { AnnotationView, ChartTypes } from "@fragiola/charts";
import type * as React from "react";
import {
    dataAttributes,
    type SvgPartProps,
    useRenderElement,
} from "../utils/use-render.ts";

/** An annotation's state. */
export interface ChartAnnotationState<T extends ChartTypes = ChartTypes> {
    /** the annotation as drawn: its pixels, its label's anchor, whether it shows */
    readonly annotation: AnnotationView<T>;
    /** it shows in the plot (`data-in-plot`) */
    readonly inPlot: boolean;
}

export type ChartAnnotationProps<T extends ChartTypes = ChartTypes> =
    SvgPartProps<
        ChartAnnotationState<T>,
        SVGLineElement | SVGRectElement | SVGCircleElement,
        "x" | "y" | "width" | "height" | "x1" | "y1" | "x2" | "y2" | "cx" | "cy"
    > & {
        annotation: AnnotationView<T>;
    };

/**
 * `Chart.Annotation`: one annotation's shape, from its pixels: a reference line's `line` across
 * the plot, a band's or a region's `rect` (cut at the plot), a point note's `circle` (its radius
 * 3 until the app gives its own, as a prop or in CSS). `data-kind` names which; its label is the
 * app's own SVG beside it, at `annotation.label`.
 */
export function ChartAnnotation<T extends ChartTypes = ChartTypes>(
    props: ChartAnnotationProps<T>,
): React.ReactElement {
    const { annotation, ...rest } = props as unknown as ChartAnnotationProps;
    const attributes = dataAttributes({
        "charts-part": "annotation",
        "annotation-id": annotation.annotationId,
        kind: annotation.kind,
        "in-plot": annotation.inPlot,
    });
    const geometry =
        annotation.kind === "line"
            ? {
                  x1: annotation.x1,
                  y1: annotation.y1,
                  x2: annotation.x2,
                  y2: annotation.y2,
              }
            : annotation.kind === "band"
              ? {
                    x: annotation.x,
                    y: annotation.y,
                    width: annotation.width,
                    height: annotation.height,
                }
              : { cx: annotation.x, cy: annotation.y, r: 3 };
    // (one hook call whatever the kind: the element's tag is its argument)
    return useRenderElement(
        annotation.kind === "line"
            ? "line"
            : annotation.kind === "band"
              ? "rect"
              : "circle",
        rest,
        {
            state: { annotation, inPlot: annotation.inPlot },
            props: { ...attributes, ...geometry },
        },
    );
}
