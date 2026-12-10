import { computed, Directive, input, type Signal } from "@angular/core";
import type { AnnotationView, ChartTypes } from "@fragiola/charts";
import {
    attributeValues,
    bindAttributes,
    bindBaseAttributes,
    dataAttributes,
} from "../utils/bind-attributes.ts";
import { injectHost } from "../utils/host.ts";

/** An annotation's state. */
export interface ChartAnnotationState<T extends ChartTypes = ChartTypes> {
    /** the annotation as drawn: its pixels, its label's anchor, whether it shows */
    readonly annotation: AnnotationView<T>;
    /** it shows in the plot (`data-in-plot`) */
    readonly inPlot: boolean;
}

/**
 * `[chartAnnotation]="annotation"`: one annotation's shape on the app's element, from its pixels:
 * a reference line on a `line` (`x1`, `y1`, `x2`, `y2`, across the plot), a band or a region on a
 * `rect` (`x`, `y`, `width`, `height`, cut at the plot), a point note on a `circle` (`cx`, `cy`; its
 * radius 3 until the app gives its own, as an attribute or CSS `r`). `data-kind` names which; its
 * label is the app's own SVG beside it, at `annotation.label`.
 */
@Directive({ selector: "[chartAnnotation]", exportAs: "chartAnnotation" })
export class ChartAnnotation<T extends ChartTypes = ChartTypes> {
    /** the annotation (`[chartAnnotation]="annotation"`, from `[chartAnnotations]`) */
    readonly annotation = input.required<AnnotationView<T>>({
        alias: "chartAnnotation",
    });
    /** the annotation's state */
    readonly state: Signal<ChartAnnotationState<T>>;

    constructor() {
        const element = injectHost<SVGElement>();
        this.state = computed(() => {
            const annotation = this.annotation();
            return { annotation, inPlot: annotation.inPlot };
        });
        bindAttributes(element, () => {
            const annotation = this.annotation() as AnnotationView;
            return {
                ...dataAttributes({
                    "charts-part": "annotation",
                    "annotation-id": annotation.annotationId,
                    kind: annotation.kind,
                    "in-plot": annotation.inPlot,
                }),
                ...attributeValues(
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
                          : { cx: annotation.x, cy: annotation.y },
                ),
            };
        });
        bindBaseAttributes(element, () =>
            this.annotation().kind === "point" ? { r: "3" } : {},
        );
    }
}
