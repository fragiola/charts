<script module lang="ts">
    import type { ChartTypes, SeriesDescriptor } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { HtmlPartProps } from "../utils/render.js";

    /** The legend's state. */
    export interface ChartLegendState<T extends ChartTypes = ChartTypes> {
        /** the series as the legend lists them */
        readonly series: readonly SeriesDescriptor<T>[];
    }

    export type ChartLegendProps<T extends ChartTypes = ChartTypes> = HtmlPartProps<
        ChartLegendState<T>,
        HTMLDivElement
    > & {
        /**
         * the last series first: a column legend then reads like a stack, whose last series is
         * on top
         */
        reversed?: boolean | undefined;
        /**
         * called per series, shown or hidden (`{#snippet children(series)}`, with a
         * `Chart.LegendItem` in it). Without it, each series is a `Chart.LegendItem` holding a
         * `Chart.LegendMarker` (hidden from assistive technology) and a `Chart.LegendLabel` (the
         * series' id, the app's own string): name the series in the snippet when its id is not
         * its name
         */
        children?: Snippet<[SeriesDescriptor<T>]> | undefined;
    };
</script>

<!--
    @component
    `Chart.Legend`: a `div` (`role="group"`, named by the app's `aria-label`; pass another `role` to
    change it) with an entry per series of the document, in the document's order (`reversed`: the
    other way). A stack's series are entries like any other: each item says its stack
    (`data-stack`) and its kind (`data-kind`). Its items are tab stops in the order it lists them,
    after the plot's when the app renders it after the plot.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { useModelValue } from "../runes/internal.svelte.js";
    import {
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";
    import ChartLegendItem from "./chart-legend-item.svelte";
    import ChartLegendLabel from "./chart-legend-label.svelte";
    import ChartLegendMarker from "./chart-legend-marker.svelte";

    let {
        reversed,
        children,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartLegendProps<T> = $props();

    const all = useModelValue((state) => state.series);
    const series = $derived(
        (reversed
            ? [...all.current].reverse()
            : all.current) as unknown as readonly SeriesDescriptor<T>[],
    );
    const refs = refProps<HTMLDivElement>((element) => {
        ref = element;
    });
    const partState = $derived<ChartLegendState<T>>({ series });
    const attrs: RenderedProps<HTMLDivElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                ...(reversed ? { "data-reversed": "" } : {}),
                "data-charts-part": "legend",
                role: "group",
                ...refs,
            },
        }),
    );
</script>

{#snippet content()}
    {#each series as descriptor (descriptor.id)}
        {#if children}
            {@render children(descriptor)}
        {:else}
            <ChartLegendItem seriesId={descriptor.id}>
                <ChartLegendMarker />
                <ChartLegendLabel />
            </ChartLegendItem>
        {/if}
    {/each}
{/snippet}

{#if render}
    {@render render({ props: attrs, state: partState, children: content })}
{:else}
    <div {...attrs}>{@render content()}</div>
{/if}
