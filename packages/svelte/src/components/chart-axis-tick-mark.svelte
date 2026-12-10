<script module lang="ts">
    import type { ChartTypes } from "@fragiola/charts";
    import type { SvgPartProps } from "../utils/render.js";
    import type { ChartAxisTickState } from "./chart-axis-tick.svelte";

    export type ChartAxisTickMarkProps<T extends ChartTypes = ChartTypes> =
        SvgPartProps<
            ChartAxisTickState<T>,
            SVGLineElement,
            "x1" | "x2" | "y1" | "y2"
        > & {
            /** how far it reaches away from the plot, in pixels (default 6); negative: into the plot */
            length?: number | undefined;
        };
</script>

<!--
    @component
    `Chart.AxisTickMark`: a tick's `line`, from the axis' edge away from the plot (down on a bottom
    axis, towards the inline start on a start axis, mirrored in rtl). Inside `Chart.AxisTick`.
    Unstyled: it has no stroke until the app gives one.
-->
<script lang="ts" generics="T extends ChartTypes = ChartTypes">
    import { axisOutward } from "@fragiola/charts";
    import { useAxisTickContext } from "../utils/axis-context.js";
    import {
        dataAttributes,
        elementProps,
        refProps,
        type RenderedProps,
    } from "../utils/render.js";

    let {
        length = 6,
        render,
        class: className,
        style,
        ref = $bindable(),
        ...rest
    }: ChartAxisTickMarkProps<T> = $props();

    const context = useAxisTickContext("AxisTickMark");
    const partState = $derived(context.state as ChartAxisTickState<T>);
    const refs = refProps<SVGLineElement>((element) => {
        ref = element;
    });
    const attrs: RenderedProps<SVGLineElement> = $derived.by(() => {
        const { axis } = partState;
        const [x, y] = axisOutward(axis.edge, axis.direction);
        return elementProps({
            rest,
            className,
            style,
            state: partState,
            own: {
                ...dataAttributes({
                    "charts-part": "axis-tick-mark",
                    "axis-id": axis.axisId as string,
                    dimension: axis.dimension,
                }),
                x1: 0,
                y1: 0,
                x2: x * length,
                y2: y * length,
                ...refs,
            },
        });
    });
</script>

{#snippet empty()}{/snippet}

{#if render}
    {@render render({ props: attrs, state: partState, children: empty })}
{:else}
    <line {...attrs} />
{/if}
