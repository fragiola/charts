<script module lang="ts">
    import type { ChartTypes } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { SvgPartProps } from "../utils/render.js";
    import type { ChartAxisTickState } from "./chart-axis-tick.svelte";

    export type ChartAxisTickLabelProps<T extends ChartTypes = ChartTypes> =
        SvgPartProps<ChartAxisTickState<T>, SVGTextElement, "x" | "y"> & {
            /** its distance from the axis' edge, away from the plot, in pixels (default 8) */
            offset?: number | undefined;
            /** the label as lines, one under the other: a tick's formatted value. Or pass `children` */
            lines?: readonly string[] | undefined;
            /** the app's own label, instead of `lines` */
            children?: Snippet | undefined;
        };
</script>

<!--
    @component
    `Chart.AxisTickLabel`: a tick's `text`, placed beside the axis' edge away from the plot and
    anchored on the tick: centred under a bottom axis and over a top one, ending at a start axis and
    starting at an end one (mirrored in rtl). Inside `Chart.AxisTick`. `text-anchor` and
    `dominant-baseline` are presentation attributes, which any CSS overrides. It renders the
    `lines` or the children it is given and no text of its own.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { tickLabelPlace } from "@fragiola/charts";
    import { useAxisTickContext } from "../utils/axis-context.js";
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";

    let {
        offset = 8,
        lines,
        children,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartAxisTickLabelProps<T> = $props();

    const context = useAxisTickContext("AxisTickLabel");
    const partState = $derived(context.state as ChartAxisTickState<T>);
    const place = $derived(
        tickLabelPlace({
            dimension: partState.axis.dimension,
            edge: partState.axis.edge,
            direction: partState.axis.direction,
            offset,
            lines: lines?.length ?? 1,
        }),
    );
    const refs = refProps<SVGTextElement>((element) => {
        ref = element;
    });
    const attrs: RenderedProps<SVGTextElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                ...dataAttributes({
                    "charts-part": "axis-tick-label",
                    "axis-id": partState.axis.axisId as string,
                    dimension: partState.axis.dimension,
                }),
                x: place.x,
                y: place.y,
                "text-anchor": place.textAnchor,
                "dominant-baseline": place.dominantBaseline,
                ...refs,
            },
        }),
    );
</script>

{#snippet content()}
    {#if children}
        {@render children()}
    {:else if lines && lines.length > 1}
        {#each lines as line, index (index)}
            <tspan
                data-charts-part="axis-tick-label-line"
                x={place.x}
                dy={`${index === 0 ? place.firstLine : place.lineHeight}em`}
            >{line}</tspan>
        {/each}
    {:else}{lines?.[0] ?? ""}{/if}
{/snippet}

{#if render}
    {@render render({ props: attrs, state: partState, children: content })}
{:else}
    <text {...attrs}>{@render content()}</text>
{/if}
