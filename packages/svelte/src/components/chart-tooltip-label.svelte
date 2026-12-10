<script module lang="ts">
    import type { ChartTypes } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { HtmlPartProps } from "../utils/render.js";
    import type { ChartTooltipItemState } from "./chart-tooltip-item.svelte";

    export type ChartTooltipLabelProps<T extends ChartTypes = ChartTypes> =
        HtmlPartProps<ChartTooltipItemState<T>, HTMLSpanElement> & {
            /** the series' name; default: its id, the app's own string */
            children?: Snippet | undefined;
        };
</script>

<!--
    @component
    `Chart.TooltipLabel`: a `span` with the series' name (`data-charts-part="tooltip-label"`), inside
    `Chart.TooltipItem`. Without children it writes the series' id, the app's own string: give the
    name as children when the id is not it.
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
    }: ChartTooltipLabelProps<T> = $props();

    const context = useTooltipItemContext("TooltipLabel");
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
            own: { "data-charts-part": "tooltip-label", ...refs },
        }),
    );
</script>

{#snippet content()}{#if children}{@render children()}{:else}{partState.point.seriesId}{/if}{/snippet}

{#if render}
    {@render render({ props: attrs, state: partState, children: content })}
{:else}
    <span {...attrs}>{@render content()}</span>
{/if}
