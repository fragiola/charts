<script module lang="ts">
    import type { ChartTypes, Tick } from "@fragiola/charts";
    import type { ClassValue } from "svelte/elements";
    import type { ChartAxisState } from "../runes/use-chart-axis.svelte.js";
    import type { SvgPartProps } from "../utils/render.js";

    /** A gridline's state. */
    export interface ChartGridlineState<T extends ChartTypes = ChartTypes> {
        readonly tick: Tick;
        readonly axis: ChartAxisState<T>;
    }

    export type ChartGridlinesProps<T extends ChartTypes = ChartTypes> =
        SvgPartProps<ChartAxisState<T>, SVGGElement> & {
            axisId: T["axisId"];
            /** each gridline's class (any of Svelte's forms), or a function of its state */
            lineClass?:
                | ClassValue
                | ((state: ChartGridlineState<T>) => ClassValue)
                | null
                | undefined;
        };
</script>

<!--
    @component
    `Chart.Gridlines`: a `line` across the plot at each tick of an axis. The `g` carries
    `data-axis-id`, `data-dimension` and, while the axis is zoomed, `data-zoomed`.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { useChartAxis } from "../runes/use-chart-axis.svelte.js";
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";

    let {
        axisId,
        lineClass,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartGridlinesProps<T> = $props();

    const part = useChartAxis<T>(() => axisId);
    const refs = refProps<SVGGElement>((element) => {
        ref = element;
    });
    const attrs: RenderedProps<SVGGElement> = $derived.by(() => {
        // the axis' attributes but its edge: gridlines cross the plot, they are on no edge
        const { "data-edge": _edge, ...own } = part.props;
        return elementProps({
            rest,
            className,
            style,
            state: part.state,
            own: { ...own, "data-charts-part": "gridlines", ...refs },
        });
    });

    /** A gridline's props: across the plot at its tick. */
    function lineProps(tick: Tick): RenderedProps<SVGLineElement> {
        const axis = part.state;
        const { plot } = axis;
        const line =
            axis.dimension === "x"
                ? {
                      x1: tick.position,
                      x2: tick.position,
                      y1: plot.y,
                      y2: plot.y + plot.height,
                  }
                : {
                      x1: plot.x,
                      x2: plot.x + plot.width,
                      y1: tick.position,
                      y2: tick.position,
                  };
        return elementProps<ChartGridlineState<T>, SVGLineElement>({
            rest: {},
            className: lineClass,
            state: { tick, axis },
            own: {
                ...dataAttributes({
                    "charts-part": "gridline",
                    dimension: axis.dimension,
                }),
                ...line,
            },
        });
    }
</script>

{#snippet content()}
    {#each part.state.ticks as tick (tick.value)}
        <line {...lineProps(tick)} />
    {/each}
{/snippet}

{#if render}
    {@render render({ props: attrs, state: part.state, children: content })}
{:else}
    <g {...attrs}>{@render content()}</g>
{/if}
