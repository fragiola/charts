<script module lang="ts">
    import type { ChartTypes } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { HtmlPartProps } from "../utils/render.js";
    import type { ChartTooltipItemState } from "./chart-tooltip-item.svelte";

    export type ChartTooltipMarkerProps<T extends ChartTypes = ChartTypes> =
        HtmlPartProps<ChartTooltipItemState<T>, HTMLSpanElement, "aria-hidden"> & {
            /** the app's own swatch (an icon); empty by default */
            children?: Snippet | undefined;
        };
</script>

<!--
    @component
    `Chart.TooltipMarker`: a `span` for the series' swatch (`data-charts-part="tooltip-marker"`),
    hidden from assistive technology, inside `Chart.TooltipItem`. Empty and unstyled: the app draws
    it, from the item's state or its `data-series-index`.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import {
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";
    import { useTooltipItemContext } from "../utils/tooltip-context.js";

    let {
        children,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartTooltipMarkerProps<T> = $props();

    const context = useTooltipItemContext("TooltipMarker");
    const partState = $derived(context.state as ChartTooltipItemState<T>);
    const refs = refProps<HTMLSpanElement>((element) => {
        ref = element;
    });
    const attrs: RenderedProps<HTMLSpanElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                "data-charts-part": "tooltip-marker",
                "aria-hidden": "true",
                ...refs,
            },
        }),
    );
</script>

{#snippet content()}{@render children?.()}{/snippet}

{#if render}
    {@render render({ props: attrs, state: partState, children: content })}
{:else}
    <span {...attrs}>{@render children?.()}</span>
{/if}
