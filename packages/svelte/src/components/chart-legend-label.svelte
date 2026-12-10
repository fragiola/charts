<script module lang="ts">
    import type { ChartTypes } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { ChartLegendItemState } from "../runes/use-chart-legend-item.svelte.js";
    import type { HtmlPartProps } from "../utils/render.js";

    export type ChartLegendLabelProps<T extends ChartTypes = ChartTypes> =
        HtmlPartProps<ChartLegendItemState<T>, HTMLSpanElement> & {
            /** the series' name; default: its id, the app's own string */
            children?: Snippet | undefined;
        };
</script>

<!--
    @component
    `Chart.LegendLabel`: a `span` with the series' name (`data-charts-part="legend-label"`), inside
    `Chart.LegendItem`. Without children it writes the series' id, the app's own string: give the
    name as children when the id is not it.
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
    }: ChartLegendLabelProps<T> = $props();

    const context = useLegendItemContext("LegendLabel");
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
            own: { "data-charts-part": "legend-label", ...refs },
        }),
    );
</script>

{#snippet content()}{#if children}{@render children()}{:else}{partState.seriesId}{/if}{/snippet}

{#if render}
    {@render render({ props: attrs, state: partState, children: content })}
{:else}
    <span {...attrs}>{@render content()}</span>
{/if}
