<script module lang="ts">
    import type { AnnotationView, ChartTypes } from "@fragiola/charts";
    import type { SvgPartProps } from "../utils/render.js";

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
</script>

<!--
    @component
    `Chart.Annotation`: one annotation's shape, from its pixels: a reference line's `line` across
    the plot, a band's or a region's `rect` (cut at the plot), a point note's `circle` (its radius
    3 until the app gives its own, as a prop or in CSS). `data-kind` names which; its label is the
    app's own SVG beside it, at `annotation.label`.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";

    let {
        annotation,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartAnnotationProps<T> = $props();

    const refs = refProps<SVGLineElement | SVGRectElement | SVGCircleElement>(
        (element) => {
            ref = element;
        },
    );
    const partState = $derived<ChartAnnotationState<T>>({
        annotation,
        inPlot: annotation.inPlot,
    });
    const own = $derived.by(() => {
        const attributes = dataAttributes({
            "charts-part": "annotation",
            "annotation-id": annotation.annotationId,
            kind: annotation.kind,
            "in-plot": annotation.inPlot,
        });
        if (annotation.kind === "line") {
            return {
                ...attributes,
                x1: annotation.x1,
                y1: annotation.y1,
                x2: annotation.x2,
                y2: annotation.y2,
            };
        }
        if (annotation.kind === "band") {
            return {
                ...attributes,
                x: annotation.x,
                y: annotation.y,
                width: annotation.width,
                height: annotation.height,
            };
        }
        return { ...attributes, cx: annotation.x, cy: annotation.y, r: 3 };
    });
    const attrs: RenderedProps<
        SVGLineElement | SVGRectElement | SVGCircleElement
    > = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: { ...own, ...refs },
        }),
    );
</script>

{#if render}
    {@render render({ props: attrs, state: partState, children: empty })}
{:else if annotation.kind === "line"}
    <line {...attrs as RenderedProps<SVGLineElement>} />
{:else if annotation.kind === "band"}
    <rect {...attrs as RenderedProps<SVGRectElement>} />
{:else}
    <circle {...attrs as RenderedProps<SVGCircleElement>} />
{/if}

{#snippet empty()}{/snippet}
