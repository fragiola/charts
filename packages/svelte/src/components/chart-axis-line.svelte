<script module lang="ts">
    import type { ChartTypes } from "@fragiola/charts";
    import type { ChartAxisState } from "../runes/use-chart-axis.svelte.js";
    import type { SvgPartProps } from "../utils/render.js";

    export type ChartAxisLineProps<T extends ChartTypes = ChartTypes> =
        SvgPartProps<ChartAxisState<T>, SVGLineElement, "x1" | "x2" | "y1" | "y2">;
</script>

<!--
    @component
    `Chart.AxisLine`: the axis' `line` along the plot's edge, inside `Chart.Axis`.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { useAxisContext } from "../utils/axis-context.js";
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";

    let {
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartAxisLineProps<T> = $props();

    const context = useAxisContext("AxisLine");
    const refs = refProps<SVGLineElement>((element) => {
        ref = element;
    });
    const axis = $derived(context.axis as ChartAxisState<T>);
    const attrs: RenderedProps<SVGLineElement> = $derived.by(() => {
        const { plot, edgePosition: at } = axis;
        const line =
            axis.dimension === "x"
                ? { x1: plot.x, x2: plot.x + plot.width, y1: at, y2: at }
                : { x1: at, x2: at, y1: plot.y, y2: plot.y + plot.height };
        return elementProps({
            rest,
            className,
            style,
            state: axis,
            own: {
                ...dataAttributes({
                    "charts-part": "axis-line",
                    "axis-id": axis.axisId as string,
                    dimension: axis.dimension,
                }),
                ...line,
                ...refs,
            },
        });
    });
</script>

{#snippet empty()}{/snippet}

{#if render}
    {@render render({ props: attrs, state: axis, children: empty })}
{:else}
    <line {...attrs} />
{/if}
