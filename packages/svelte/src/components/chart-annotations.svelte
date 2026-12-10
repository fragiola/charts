<script module lang="ts">
    import type {
        AnnotationKind,
        AnnotationView,
        ChartTypes,
    } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { SvgPartProps } from "../utils/render.js";

    /** The annotations layer's state. */
    export interface ChartAnnotationsState {
        /** how many annotations it draws */
        readonly count: number;
    }

    export type ChartAnnotationsProps<T extends ChartTypes = ChartTypes> =
        SvgPartProps<ChartAnnotationsState, SVGGElement> & {
            /** only the annotations of this kind (`"line"`, `"band"`, `"point"`) */
            kind?: AnnotationKind | undefined;
            /**
             * called per annotation (`{#snippet children(annotation)}`; default: a bare
             * `Chart.Annotation`): its shape and the app's label
             */
            children?: Snippet<[AnnotationView<T>]> | undefined;
        };
</script>

<!--
    @component
    `Chart.Annotations`: a `g` with one `Chart.Annotation` (or the app's `children`) per annotation
    of the document, in its order, placed by the core from the axes (a zoom or a pan places them
    again). Over or under the series by where it is in the plot; two of them with `kind` put bands
    under the marks and lines over them.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { useEngineValue } from "../runes/internal.svelte.js";
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";
    import ChartAnnotation from "./chart-annotation.svelte";

    let {
        kind,
        children,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartAnnotationsProps<T> = $props();

    const all = useEngineValue(
        ["view"],
        (engine) => engine.get("view").annotations,
    );
    const annotations = $derived(
        (kind === undefined
            ? all.current
            : all.current.filter(
                  (annotation) => annotation.kind === kind,
              )) as readonly AnnotationView<T>[],
    );
    const refs = refProps<SVGGElement>((element) => {
        ref = element;
    });
    const partState = $derived<ChartAnnotationsState>({
        count: annotations.length,
    });
    const attrs: RenderedProps<SVGGElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                ...dataAttributes({ "charts-part": "annotations" }),
                ...refs,
            },
        }),
    );
</script>

{#snippet content()}
    {#each annotations as annotation (annotation.annotationId)}
        {#if children}
            {@render children(annotation)}
        {:else}
            <ChartAnnotation {annotation} />
        {/if}
    {/each}
{/snippet}

{#if render}
    {@render render({ props: attrs, state: partState, children: content })}
{:else}
    <g {...attrs}>{@render content()}</g>
{/if}
