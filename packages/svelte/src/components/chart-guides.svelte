<script module lang="ts">
    import type { Guide } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { SvgPartProps } from "../utils/render.js";

    /** The guides layer's state. */
    export interface ChartGuidesState {
        readonly count: number;
    }

    export type ChartGuidesProps = SvgPartProps<ChartGuidesState, SVGGElement> & {
        /** only the guides of this kind (`"ring"`, `"spoke"`, ...) */
        kind?: string | undefined;
        /** called per guide (`{#snippet children(guide)}`; default: a bare `Chart.Guide`); its labels are the app's */
        children?: Snippet<[Guide]> | undefined;
    };
</script>

<!--
    @component
    `Chart.Guides`: a `g` with one `Chart.Guide` (or the app's `children`) per guide of the layout.
    As `Chart.Marks`, during a zoom, a pan or a layout's drag the guides drawn at rest stay and one
    transform on the layer follows the viewport; they are drawn again at rest.
-->
<script lang="ts">
    import { type LayoutView, layoutStep } from "@fragiola/charts";
    import { useEngineValue } from "../runes/internal.svelte.js";
    import { useChartGesture } from "../runes/use-chart-gesture.svelte.js";
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";
    import ChartGuide from "./chart-guide.svelte";

    let {
        kind,
        children,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartGuidesProps = $props();

    const current = useEngineValue(["view"], (engine) => engine.get("view").layout);
    const gesture = useChartGesture();
    let atRest: LayoutView | undefined;
    const drawn = $derived.by(() => {
        const { zooming, panning, pressing } = gesture.current;
        const step = layoutStep(
            atRest,
            current.current,
            zooming || panning || pressing,
        );
        if (!step) atRest = current.current;
        return { step, layout: step ? atRest : current.current };
    });
    const guides = $derived(
        (drawn.layout?.guides ?? []).filter(
            (guide) => kind === undefined || guide.kind === kind,
        ),
    );
    const refs = refProps<SVGGElement>((element) => {
        ref = element;
    });
    const partState = $derived<ChartGuidesState>({ count: guides.length });
    const attrs: RenderedProps<SVGGElement> = $derived.by(() => {
        const { step } = drawn;
        return elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                ...dataAttributes({ "charts-part": "guides" }),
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
    {#each guides as guide (`${guide.kind}\u0000${guide.index}\u0000${guide.seriesId ?? ""}`)}
        {#if children}
            {@render children(guide)}
        {:else}
            <ChartGuide {guide} />
        {/if}
    {/each}
{/snippet}

{#if render}
    {@render render({ props: attrs, state: partState, children: content })}
{:else}
    <g {...attrs}>{@render content()}</g>
{/if}
