<script module lang="ts">
    import type { Guide } from "@fragiola/charts";
    import type { SvgPartProps } from "../utils/render.js";

    /** A guide's state. */
    export interface ChartGuideState {
        readonly guide: Guide;
    }

    export type ChartGuideProps = SvgPartProps<
        ChartGuideState,
        SVGPathElement,
        "d"
    > & {
        guide: Guide;
    };
</script>

<!--
    @component
    `Chart.Guide`: one guide of the chart's layout as a `path` (a ring, a spoke, a band, a tick, a
    radar's area, a needle, a 3D axis), `data-kind` naming it.
-->
<script lang="ts">
    import { markPath } from "@fragiola/charts";
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";

    let {
        guide,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartGuideProps = $props();

    const refs = refProps<SVGPathElement>((element) => {
        ref = element;
    });
    const partState = $derived<ChartGuideState>({ guide });
    const attrs: RenderedProps<SVGPathElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                ...dataAttributes({
                    "charts-part": "guide",
                    kind: guide.kind,
                    index: guide.index,
                    "series-id": guide.seriesId,
                }),
                d: markPath(guide.shape),
                ...refs,
            },
        }),
    );
</script>

{#if render}
    {@render render({ props: attrs, state: partState, children: empty })}
{:else}
    <path {...attrs} />
{/if}

{#snippet empty()}{/snippet}
