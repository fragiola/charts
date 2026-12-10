<script module lang="ts">
    import type {
        ChartTypes,
        Hover,
        HoverTarget,
        PlotRect,
    } from "@fragiola/charts";
    import type { Snippet } from "svelte";
    import type { SvgPartProps } from "../utils/render.js";

    /** The crosshair's state: the hover (never null while the crosshair is rendered) and the plot. */
    export interface ChartCrosshairState<T extends ChartTypes = ChartTypes> {
        readonly hover: Hover<T>;
        readonly plot: PlotRect;
        /** a point is under the pointer */
        readonly targeted: boolean;
        /**
         * the points the crosshair shows: the one under the pointer (`scope="point"`), or every
         * visible series' point at its place on the category or x axis (`scope="axis"`)
         */
        readonly points: readonly HoverTarget<T>[];
    }

    export type ChartCrosshairProps<T extends ChartTypes = ChartTypes> =
        SvgPartProps<ChartCrosshairState<T>, SVGGElement> & {
            /**
             * which points it shows: `"point"` (default), the one under the pointer; `"axis"`,
             * every series' point at that place
             */
            scope?: "point" | "axis" | undefined;
            /**
             * default: a `Chart.CrosshairLine` and a `Chart.CrosshairMarker` per point of the
             * scope. The snippet gets the state (`state.points`)
             */
            children?: Snippet<[ChartCrosshairState<T>]> | undefined;
        };

    const NO_POINTS: readonly HoverTarget[] = Object.freeze([]);
</script>

<!--
    @component
    `Chart.Crosshair`: a `g` rendered only while the pointer is over the plot. The only parts that
    update on a pointer move are the crosshair and the tooltip.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { useEngineValue } from "../runes/internal.svelte.js";
    import { useChartHover } from "../runes/use-chart-hover.svelte.js";
    import { setCrosshairContext } from "../utils/crosshair-context.js";
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";
    import ChartCrosshairLine from "./chart-crosshair-line.svelte";
    import ChartCrosshairMarker from "./chart-crosshair-marker.svelte";

    let {
        scope = "point",
        children,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartCrosshairProps<T> = $props();

    const hover = useChartHover();
    const plot = useEngineValue(["view"], (engine) => engine.get("view").plot);
    const points = useEngineValue(["hover", "view"], (engine) =>
        scope === "axis"
            ? engine.get("hover-points")
            : (engine.get("hover")?.target ?? null),
    );
    const partState = $derived.by((): ChartCrosshairState | null => {
        const now = hover.current;
        if (!now) return null;
        const shown = points.current;
        return {
            hover: now,
            plot: plot.current,
            targeted: now.target !== null,
            points: Array.isArray(shown)
                ? shown
                : shown
                  ? [shown as HoverTarget]
                  : NO_POINTS,
        };
    });
    // the parts inside read the last state while they go away with the hover
    let shown: ChartCrosshairState | null = null;
    setCrosshairContext({
        get state() {
            if (partState) shown = partState;
            return (partState ?? shown) as ChartCrosshairState;
        },
    });
    const refs = refProps<SVGGElement>((element) => {
        ref = element;
    });
    const attrs: RenderedProps<SVGGElement> | null = $derived(
        partState
            ? elementProps({
                  rest,
                  className,
                  style,
                  state: partState as ChartCrosshairState<T>,
                  own: {
                      ...dataAttributes({
                          "charts-part": "crosshair",
                          scope,
                          targeted: partState.targeted,
                      }),
                      "pointer-events": "none",
                      ...refs,
                  },
              })
            : null,
    );
</script>

{#snippet content()}
    {#if partState}
        {#if children}
            {@render children(partState as ChartCrosshairState<T>)}
        {:else}
            <ChartCrosshairLine />
            {#each partState.points as point (point.seriesId)}
                <ChartCrosshairMarker {point} />
            {/each}
        {/if}
    {/if}
{/snippet}

{#if partState && attrs}
    {#if render}
        {@render render({
            props: attrs,
            state: partState as ChartCrosshairState<T>,
            children: content,
        })}
    {:else}
        <g {...attrs}>{@render content()}</g>
    {/if}
{/if}
