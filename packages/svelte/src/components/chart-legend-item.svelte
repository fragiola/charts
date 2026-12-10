<script module lang="ts">
    import type { ChartTypes } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { ChartLegendItemState } from "../runes/use-chart-legend-item.svelte.js";
    import type { HtmlPartProps } from "../utils/render.js";

    export type ChartLegendItemProps<T extends ChartTypes = ChartTypes> =
        HtmlPartProps<
            ChartLegendItemState<T>,
            HTMLButtonElement,
            "aria-pressed" | "type"
        > & {
            seriesId: T["seriesId"];
            /**
             * the app's label (the series' name): no text of the adapter's. `Chart.LegendMarker`
             * and `Chart.LegendLabel` read its series, or the app's own elements
             */
            children?: Snippet | undefined;
        };
</script>

<!--
    @component
    `Chart.LegendItem`: a toggle `button` for a series (`aria-pressed` while shown, `data-hidden`
    while hidden, `data-focused` while the keyboard's focus in the plot is on its series): a click
    runs `series.toggle`.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { useChartLegendItem } from "../runes/use-chart-legend-item.svelte.js";
    import { setLegendItemContext } from "../utils/legend-context.js";
    import {
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";

    let {
        seriesId,
        children,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartLegendItemProps<T> = $props();

    const item = useChartLegendItem<T>(() => seriesId);
    setLegendItemContext({
        get state() {
            return item.state as unknown as ChartLegendItemState;
        },
    });
    const refs = refProps<HTMLButtonElement>((element) => {
        ref = element;
    });
    const attrs: RenderedProps<HTMLButtonElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: item.state,
            own: { ...item.props, type: "button", ...refs },
        }),
    );
</script>

{#snippet content()}{@render children?.()}{/snippet}

{#if render}
    {@render render({ props: attrs, state: item.state, children: content })}
{:else}
    <button {...attrs}>{@render children?.()}</button>
{/if}
