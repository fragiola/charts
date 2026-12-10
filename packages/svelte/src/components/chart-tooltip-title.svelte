<script module lang="ts">
    import type { ChartTypes } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { HtmlPartProps } from "../utils/render.js";
    import type { ChartTooltipState } from "./chart-tooltip.svelte";

    export type ChartTooltipTitleProps<T extends ChartTypes = ChartTypes> =
        HtmlPartProps<ChartTooltipState<T>, HTMLDivElement> & {
            /**
             * the app's title; default: the place along the axis as the root's `format` writes it
             * (a category, a date, a number), and nothing without one
             */
            children?: Snippet | undefined;
        };
</script>

<!--
    @component
    `Chart.TooltipTitle`: a `div` heading the tooltip's content (`data-charts-part="tooltip-title"`),
    inside `Chart.Tooltip`. Without children it writes the target's place along the axis its series
    is laid on, with the root's `format`.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { pointValues } from "@fragiola/charts";
    import { useSeriesOf } from "../runes/internal.svelte.js";
    import {
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";
    import { useTooltipContext } from "../utils/tooltip-context.js";

    let {
        children,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartTooltipTitleProps<T> = $props();

    const tooltip = useTooltipContext("TooltipTitle");
    const partState = $derived(tooltip.state as unknown as ChartTooltipState<T>);
    const series = useSeriesOf(() => tooltip.state.target.seriesId);
    const place = $derived(
        tooltip.text
            ? pointValues(tooltip.state.target, series.current)
            : undefined,
    );
    const refs = refProps<HTMLDivElement>((element) => {
        ref = element;
    });
    const attrs: RenderedProps<HTMLDivElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: { "data-charts-part": "tooltip-title", ...refs },
        }),
    );
</script>

{#snippet content()}{#if children}{@render children()}{:else if place}{tooltip.text?.(place.alongAxisId, place.along)}{/if}{/snippet}

{#if render}
    {@render render({ props: attrs, state: partState, children: content })}
{:else}
    <div {...attrs}>{@render content()}</div>
{/if}
