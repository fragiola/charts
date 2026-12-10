<script module lang="ts">
    import type { ChartTypes } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { ChartLegendItemState } from "../runes/use-chart-legend-item.svelte.js";
    import type { HtmlPartProps } from "../utils/render.js";

    export type ChartLegendMarkerProps<T extends ChartTypes = ChartTypes> =
        HtmlPartProps<ChartLegendItemState<T>, HTMLSpanElement, "aria-hidden"> & {
            /** the app's own swatch (an icon); empty by default */
            children?: Snippet | undefined;
        };
</script>

<!--
    @component
    `Chart.LegendMarker`: a `span` for the series' swatch (`data-charts-part="legend-marker"`),
    hidden from assistive technology, inside `Chart.LegendItem`. Empty and unstyled: the app draws
    it, from the item's state or its `data-series-index`.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { useLegendItemContext } from "../utils/legend-context.js";
    import {
        elementProps,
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
    }: ChartLegendMarkerProps<T> = $props();

    const context = useLegendItemContext("LegendMarker");
    const partState = $derived(context.state as ChartLegendItemState<T>);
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
                "data-charts-part": "legend-marker",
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
