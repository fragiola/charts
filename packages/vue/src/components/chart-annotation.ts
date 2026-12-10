import type { AnnotationView, ChartTypes } from "@fragiola/charts";
import {
    type ChartComponent,
    definePrimitive,
    type PrimitiveProps,
} from "../utils/primitive.ts";
import {
    dataAttributes,
    type RenderSlot,
    renderElement,
} from "../utils/render.ts";

/** An annotation's state. */
export interface ChartAnnotationState<T extends ChartTypes = ChartTypes> {
    /** the annotation as drawn: its pixels, its label's anchor, whether it shows */
    readonly annotation: AnnotationView<T>;
    /** it shows in the plot (`data-in-plot`) */
    readonly inPlot: boolean;
}

export interface ChartAnnotationProps<T extends ChartTypes = ChartTypes>
    extends PrimitiveProps {
    annotation: AnnotationView<T>;
}

export type ChartAnnotationSlots<T extends ChartTypes = ChartTypes> =
    RenderSlot<ChartAnnotationState<T>>;

/**
 * `Chart.Annotation`: one annotation's shape, from its pixels: a reference line's `line` across
 * the plot, a band's or a region's `rect` (cut at the plot), a point note's `circle` (its radius
 * 3 until the app gives its own, as an attribute or in CSS). `data-kind` names which; its label
 * is the app's own SVG beside it, at `annotation.label`.
 */
export const ChartAnnotation: ChartComponent<
    ChartAnnotationProps,
    ChartAnnotationSlots
> = definePrimitive<ChartAnnotationProps, ChartAnnotationSlots>(
    "Annotation",
    ["annotation", "as"],
    (props, { attrs, slots }) =>
        () => {
            const { annotation } = props;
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
            return renderElement({
                tag:
                    annotation.kind === "line"
                        ? "line"
                        : annotation.kind === "band"
                          ? "rect"
                          : "circle",
                as: props.as,
                attrs,
                render: slots.render,
                state: { annotation, inPlot: annotation.inPlot },
                props: {
                    ...dataAttributes({
                        "charts-part": "annotation",
                        "annotation-id": annotation.annotationId,
                        kind: annotation.kind,
                        "in-plot": annotation.inPlot,
                    }),
                    ...geometry,
                },
            });
        },
);
