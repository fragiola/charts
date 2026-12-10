<script module lang="ts">
    import type { ChartPointDatum, ChartTypes } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { SvgPartProps } from "../utils/render.js";

    /** The selected points' layer state. */
    export interface ChartSelectedPointsState {
        readonly count: number;
    }

    export type ChartSelectedPointsProps<T extends ChartTypes = ChartTypes> =
        SvgPartProps<ChartSelectedPointsState, SVGGElement> & {
            /**
             * called per selected point of a visible series (`{#snippet children(point)}`;
             * default: a bare `Chart.Point`)
             */
            children?: Snippet<[ChartPointDatum<T>]> | undefined;
        };
</script>

<!--
    @component
    `Chart.SelectedPoints`: a `g` (clipped to the plot) with a mark per selected point, wherever the
    series is drawn: the way a canvas chart shows its selection in the DOM layer, with `class` and
    `data-*` like any part. A point of a hidden series, or past its data's end, is left out.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { selectedPoints } from "@fragiola/charts";
    import { useEngineValue, useModelValue } from "../runes/internal.svelte.js";
    import { findPlotClip, useChartInternal } from "../utils/context.js";
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";
    import ChartPoint from "./chart-point.svelte";

    let {
        children,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartSelectedPointsProps<T> = $props();

    const internal = useChartInternal();
    const clipId = findPlotClip();
    const selection = useModelValue((state) => state.selection);
    const view = useEngineValue(["view"], (engine) => engine.get("view"));
    const points = $derived(
        selectedPoints(selection.current, view.current, internal.chart.data),
    );
    const refs = refProps<SVGGElement>((element) => {
        ref = element;
    });
    const partState = $derived<ChartSelectedPointsState>({
        count: points.length,
    });
    const attrs: RenderedProps<SVGGElement> = $derived(
        elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                ...dataAttributes({ "charts-part": "selected-points" }),
                "clip-path": clipId ? `url(#${clipId})` : undefined,
                ...refs,
            },
        }),
    );
</script>

{#snippet content()}
    {#each points as point (`${point.seriesId}\u0000${point.index}`)}
        {#if children}
            {@render children(point as ChartPointDatum<T>)}
        {:else}
            <ChartPoint {point} />
        {/if}
    {/each}
{/snippet}

{#if render}
    {@render render({ props: attrs, state: partState, children: content })}
{:else}
    <g {...attrs}>{@render content()}</g>
{/if}
