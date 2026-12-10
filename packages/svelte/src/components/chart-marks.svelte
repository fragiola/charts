<script module lang="ts">
    import type { ChartTypes, Mark } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { SvgPartProps } from "../utils/render.js";

    /** The marks layer's state. */
    export interface ChartMarksState {
        readonly count: number;
    }

    export type ChartMarksProps<T extends ChartTypes = ChartTypes> = SvgPartProps<
        ChartMarksState,
        SVGGElement
    > & {
        /** only this series' marks */
        seriesId?: T["seriesId"] | undefined;
        /** only the marks of this part (`"stem"`, `"head"`); `null`: only those of none */
        part?: string | null | undefined;
        /** only the selected marks: a canvas-drawn layout's selection in the DOM */
        selected?: boolean | undefined;
        /** only the hovered mark: a canvas-drawn layout's hover in the DOM */
        hovered?: boolean | undefined;
        /** called per mark (`{#snippet children(mark)}`; default: a bare `Chart.Mark`) */
        children?: Snippet<[Mark]> | undefined;
    };
</script>

<!--
    @component
    `Chart.Marks`: a `g` with one `Chart.Mark` (or the app's `children`) per mark of the chart's
    layout, in drawing order. During a zoom, a pan or a layout's drag the marks drawn at rest stay,
    and one transform on the layer follows the viewport (`layoutStep`); they are drawn again at
    rest.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import {
        isBufferView,
        type LayoutView,
        layoutStep,
    } from "@fragiola/charts";
    import { useEngineValue, useModelValue } from "../runes/internal.svelte.js";
    import { useChartGesture } from "../runes/use-chart-gesture.svelte.js";
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";
    import ChartMark from "./chart-mark.svelte";

    let {
        seriesId,
        part,
        selected,
        hovered,
        children,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartMarksProps<T> = $props();

    const current = useEngineValue(["view"], (engine) => engine.get("view").layout);
    const gesture = useChartGesture();
    // a layout on the render pipeline: during a gesture the marks drawn at rest stay, and one
    // transform on the layer follows the viewport; the hovered or selected marks alone are drawn
    // again
    let atRest: LayoutView | undefined;
    const drawn = $derived.by(() => {
        const { zooming, panning, pressing } = gesture.current;
        const step = layoutStep(
            atRest,
            current.current,
            (zooming || panning || pressing) &&
                hovered === undefined &&
                selected === undefined,
            true,
        );
        if (!step) atRest = current.current;
        return { step, layout: step ? atRest : current.current };
    });
    const hover = useEngineValue(["hover"], (engine) =>
        hovered ? (engine.get("hover")?.target ?? null) : undefined,
    );
    const selection = useModelValue((state) =>
        selected ? state.selection : undefined,
    );
    const marks = $derived.by((): readonly Mark[] => {
        const { layout } = drawn;
        // the hovered and selected marks are made on their own: a layout on the render pipeline
        // makes every mark as an object only when all of them are read
        if (hover.current !== undefined) {
            const mark = hover.current ? layout?.markOf(hover.current) : undefined;
            return mark ? [mark] : [];
        }
        if (selection.current) {
            return selection.current.flatMap((point) => {
                const mark = layout?.markOf(point);
                return mark ? [mark] : [];
            });
        }
        // a culled map view lists the marks in view; the layer draws them all (a pan shows the rest)
        const all =
            (layout && isBufferView(layout) ? layout.allMarks : layout?.marks) ??
            [];
        if (seriesId === undefined && part === undefined) return all;
        return all.filter(
            (mark) =>
                (seriesId === undefined || mark.seriesId === seriesId) &&
                (part === undefined || (mark.part ?? null) === part),
        );
    });
    const refs = refProps<SVGGElement>((element) => {
        ref = element;
    });
    const partState = $derived<ChartMarksState>({ count: marks.length });
    const attrs: RenderedProps<SVGGElement> = $derived.by(() => {
        const { step } = drawn;
        return elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                ...dataAttributes({ "charts-part": "marks" }),
                ...(step
                    ? {
                          transform: `matrix(${step.x.k} 0 0 ${step.y.k} ${step.x.t} ${step.y.t})`,
                      }
                    : {}),
                ...refs,
            },
        });
    });
</script>

{#snippet content()}
    {#each marks as mark (`${mark.seriesId}\u0000${mark.index}\u0000${mark.part ?? ""}`)}
        {#if children}
            {@render children(mark)}
        {:else}
            <ChartMark {mark} />
        {/if}
    {/each}
{/snippet}

{#if render}
    {@render render({ props: attrs, state: partState, children: content })}
{:else}
    <g {...attrs}>{@render content()}</g>
{/if}
