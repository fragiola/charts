<script module lang="ts">
    import type { PlotRect } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { HtmlPartProps } from "../utils/render.js";

    /** The empty state's state: the plot it covers. */
    export interface ChartEmptyState {
        readonly plot: PlotRect;
    }

    export type ChartEmptyProps = HtmlPartProps<ChartEmptyState, HTMLDivElement> & {
        /** what the chart shows while it has no data: the app's message and actions */
        children?: Snippet | undefined;
    };
</script>

<!--
    @component
    `Chart.Empty`: the app's children while the chart has no data (no series of the document has a
    point in the data store), in a `div` over the plot area; nothing is rendered while there is
    data. It has no text, no role and no name of its own. A sibling of `Chart.Plot`, inside
    `Chart.Root`. It reads the emptiness alone: appending to a chart that has data, or replacing its
    data, renders it zero times.
-->
<script lang="ts">
    import { useEngineValue } from "../runes/internal.svelte.js";
    import { useChartEmpty } from "../runes/use-chart-empty.svelte.js";
    import {
        elementProps,
        px,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";

    let {
        children,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartEmptyProps = $props();

    const empty = useChartEmpty();
    const plot = useEngineValue(["view"], (engine) => engine.get("view").plot);
    const refs = refProps<HTMLDivElement>((element) => {
        ref = element;
    });
    const partState = $derived<ChartEmptyState>({ plot: plot.current });
    const attrs: RenderedProps<HTMLDivElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: { "data-charts-part": "empty", ...refs },
            structural: {
                position: "absolute",
                left: px(partState.plot.x),
                top: px(partState.plot.y),
                width: px(Math.max(0, partState.plot.width)),
                height: px(Math.max(0, partState.plot.height)),
            },
        }),
    );
</script>

{#snippet content()}{@render children?.()}{/snippet}

{#if empty.current}
    {#if render}
        {@render render({ props: attrs, state: partState, children: content })}
    {:else}
        <div {...attrs}>{@render children?.()}</div>
    {/if}
{/if}
